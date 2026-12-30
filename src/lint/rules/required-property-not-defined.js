import { operationsOf, propertyOperations } from "../analysis.js";
import { documentForLint } from "../document.js";
import { lintRule } from "../lint-rule.js";
import { isNegated, schemaGroup } from "../schema-group.js";
import { nodeFor } from "../utilities.js";

/**
 * @import { Node } from "unist"
 * @import { Expression } from "../../kernel/kernel.d.ts"
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
 */

/**
 * @typedef {{ schemaNode: JsonSchemaNode; keywordNode: JsonSchemaKeywordNode; name: string }} Required
 */

/**
 * A required property is `hasProperty`, and what defines one is `property`
 * or `eachProperty` (`propertyOperations`). An `unevaluated` selector
 * defines every one. So no keyword is named.
 *
 * A `hasProperty` in a condition tests for the property instead of
 * requiring it: `required` in `if`, or a property that `dependentRequired`
 * or `dependencies` depends on. The message doesn't say it's required, so
 * it's true of both.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const requiredPropertyNotDefined = lintRule({ origin: "json-schema-lint:required-property-not-defined", url: "https://hyperjump.io/json-schema/linting/rules/required-property-not-defined/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  const lowered = document.schemas;

  /** @type Required[] */
  const requireds = [];
  for (const [schemaNode, keywords] of lowered) {
    for (const { group, keywordNode } of keywords) {
      for (const name of new Set(namedIn(group.expression))) {
        requireds.push({ schemaNode, keywordNode, name });
      }
    }
  }

  // A schema in the group can be in another document, whose schemas are in
  // `reached`
  for (const { schemaNode, keywordNode, name } of requireds) {
    const group = schemaGroup(document, schemaNode);

    // A schema in `not` requires that a property isn't there
    if (group.unknown || isNegated(group, schemaNode)) {
      continue;
    }

    // A schema that's a reference (draft-04 through draft-07) ignores what's
    // next to it, so it doesn't define anything
    const defining = group.schemas
      .filter((member) => member.type === "json-schema")
      .map((member) => document.reached.get(member) ?? []);

    // A group that defines no properties, and could be applied from another
    // document, is likely meant to be combined with one that does
    if (group.open && !defining.some(definesAny)) {
      continue;
    }

    const defined = defining.some((keywords) => {
      const operations = propertyOperations(keywords, name);
      return operations === undefined || operations.length > 0 || readsUnevaluated(keywords);
    });
    if (!defined) {
      file.message(`'${name}' isn't defined by 'properties' or 'patternProperties', so it can have any value`, { ancestors: nameNodes(keywordNode, name) });
    }
  }
});

export default requiredPropertyNotDefined;

/**
 * The properties a keyword's expression names with `hasProperty`: the ones
 * it requires, and in a `cases`, the ones a condition tests for and the
 * ones a branch requires, like the properties `dependentRequired` depends
 * on and the ones it requires then. A schema it applies is a schema of its
 * own.
 *
 * @type (expression: Expression | null) => string[]
 */
const namedIn = (expression) => {
  if (expression === null) {
    return [];
  } else if (expression.op === "hasProperty") {
    return [expression.name];
  } else if (expression.op === "all") {
    return expression.of.flatMap(namedIn);
  } else if (expression.op === "cases") {
    return [...expression.cases.flatMap(([condition, then]) => [...namedIn(condition), ...namedIn(then)]), ...namedIn(expression.otherwise)];
  }
  return [];
};

/**
 * Where a property name is in a keyword's value: the item that's the name
 * in an array, like `required`'s, or in an object, like
 * `dependentRequired`'s, the key that's the name, or the item that's the
 * name in one of its arrays. A key has no location of its own, so it comes
 * after its property, which does. It's the keyword if the name isn't found.
 *
 * @type (keywordNode: JsonSchemaKeywordNode, name: string) => Node[]
 */
const nameNodes = (keywordNode, name) => {
  const found = nodeFor(keywordNode, name);
  if (found?.type === "json-property") {
    const propertyNode = /** @type {Node & { children: Node[] }} */ (/** @type unknown */ (found));
    return [propertyNode, propertyNode.children[0]];
  } else if (found !== undefined) {
    return [found];
  }

  const valueNode = /** @type JsonSchemaNode */ (keywordNode.children[1]);
  if (valueNode.jsonType === "object") {
    for (const entryNode of valueNode.children) {
      const dependencies = entryNode.children[1];
      if (dependencies.jsonType === "array") {
        const itemNode = dependencies.children.find((itemNode) => itemNode.jsonType === "string" && itemNode.value === name);
        if (itemNode !== undefined) {
          return [itemNode];
        }
      }
    }
  }
  return [keywordNode];
};

/** @type (keywords: LoweredKeyword[]) => boolean */
const definesAny = (keywords) => keywords.some(({ group }) => operationsOf(group.expression)
  .some((operation) => operation.op === "property" || operation.op === "eachProperty"));

/** @type (keywords: LoweredKeyword[]) => boolean */
const readsUnevaluated = (keywords) => keywords.some(({ group }) => operationsOf(group.expression)
  .some((operation) => operation.op === "eachProperty" && "unevaluated" in operation.select));
