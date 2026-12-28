import { SKIP, visit } from "unist-util-visit";
import { subexpressions } from "../../kernel/kernel.js";
import { keywordDefinitionUri } from "../../keywords/unknown.js";
import { operationsOf, propertyOperations } from "../analysis.js";
import { schemasIn } from "../applied.js";
import { affectsAReader, effectOf } from "../effect.js";
import { documentForLint } from "../document.js";
import { emptyArrays } from "../empty-arrays.js";
import { lintRule } from "../lint-rule.js";
import { hasAny, referableSchemas } from "../referable.js";
import { marksAreRead, schemaGroup } from "../schema-group.js";

/**
 * @import { Node } from "unist"
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 * @import { Expression } from "../../kernel/kernel.d.ts"
 * @import { LintDocument } from "../document.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
 */

const unknownUri = "https://json-schema.org/keyword/unknown";

/**
 * What a keyword or a schema does is what it lowers to, and what the
 * keywords that read it lower to with it, so no keyword is named.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const noEffect = lintRule({ origin: "json-schema-lint:no-effect", url: "https://hyperjump.io/json-schema/linting/rules/no-effect/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  // Without one of these, a reference would find nothing
  const referable = referableSchemas(document);

  /** @type Map<Node, string> */
  const messages = new Map();
  for (const [schemaNode, keywords] of document.schemas) {
    for (const keywordNode of keywordsWithoutEffect(document, schemaNode, keywords)) {
      if (!hasAny(keywordNode, referable)) {
        messages.set(keywordNode, `'${keywordNode.children[0].value}' has no effect`);
      }
    }

    for (const keyword of keywords) {
      for (const { keywordNode, schemaNode } of schemasWithoutEffect(document, keyword)) {
        if (hasAny(schemaNode, referable)) {
          continue;
        } else if (schemaNode === keywordNode.children[1]) {
          messages.set(keywordNode, `'${keywordNode.children[0].value}' has no effect`);
        } else {
          messages.set(schemaNode, "This schema has no effect, because every value is valid against it");
        }
      }
    }
  }

  // What's in something with no effect goes with it
  visit(tree, (node) => {
    const message = messages.get(node);
    if (message !== undefined) {
      file.message(message, { ancestors: [node] });
      return SKIP;
    }
  });
});

export default noEffect;

/**
 * The keywords of a schema that are the same as leaving them out
 *
 * @type (document: LintDocument, schemaNode: JsonSchemaNode, keywords: LoweredKeyword[]) => JsonSchemaKeywordNode[]
 */
const keywordsWithoutEffect = (document, schemaNode, keywords) => {
  const keywordNodes = /** @type JsonSchemaKeywordNode[] */ (schemaNode.jsonType === "object" ? schemaNode.children : []);
  return keywordNodes.filter((keywordNode) => {
    // An unknown keyword is `unknown-keyword`'s, so its `ignore` option
    // works, and an empty array the specs don't allow is `empty-array`'s
    if (keywordDefinitionUri(keywordNode.keywordUri) === unknownUri || emptyArrays(keywordNode).length > 0 || affectsAReader(keywords, keywordNode)) {
      return false;
    }

    const keyword = keywords.find((keyword) => keyword.keywordNode === keywordNode);
    if (keyword === undefined) {
      // A sibling that every keyword that reads it lowers the same without
      return keywords.some(({ sourceNodes }) => sourceNodes.includes(keywordNode));
    } else if (isWithoutSibling(document, keyword)) {
      return false;
    }

    const effect = effectOf(document, keyword);
    if (effect === "none" || effect === "some") {
      return effect === "none";
    }

    // What isn't in the document could read the marks of an open group.
    // That's a reason to mark particular properties or items, but not to
    // mark everything, which leaves an `unevaluated*` nothing to do.
    const group = schemaGroup(document, schemaNode);
    if ((effect === "marks" && group.open) || marksAreRead(document, group)) {
      return false;
    }

    // A keyword that's all that defines a property the group requires says
    // the property is meant to have any value, which is what
    // `required-property-not-defined` asks for
    const others = group.schemas
      .flatMap((member) => document.reached.get(/** @type JsonSchemaNode */ (member)) ?? [])
      .filter((other) => other.keywordNode !== keywordNode);
    return !requiredIn(document, group).some((name) => {
      return propertyOperations([keyword], name)?.length !== 0 && propertyOperations(others, name)?.length === 0;
    });
  });
};

/**
 * Whether a keyword does nothing because a sibling it depends on isn't there
 * or isn't the right kind, like `contentSchema` without `contentMediaType`. A
 * rule about those keywords reports it, and says why.
 *
 * @type (document: LintDocument, keyword: LoweredKeyword) => boolean
 */
const isWithoutSibling = (document, { group, keywordNode }) => {
  const { siblings } = document.definitions.keywords[keywordDefinitionUri(keywordNode.keywordUri)] ?? {};
  return siblings !== undefined && group.expression.op === "pass";
};

/**
 * The properties the schemas of a group require (`hasProperty`)
 *
 * @type (document: LintDocument, group: ReturnType<typeof schemaGroup>) => string[]
 */
const requiredIn = (document, group) => {
  return group.schemas.flatMap((member) => (document.reached.get(/** @type JsonSchemaNode */ (member)) ?? []).flatMap((keyword) => {
    return operationsOf(keyword.group.expression).flatMap((operation) => operation.op === "hasProperty" ? [operation.name] : []);
  }));
};

/**
 * The schemas a keyword applies that it would be the same without, each
 * with the keyword it's in, which can be a sibling, like `then` for `if`
 *
 * @type (document: LintDocument, keyword: LoweredKeyword) => { keywordNode: JsonSchemaKeywordNode; schemaNode: JsonSchemaNode }[]
 */
const schemasWithoutEffect = (document, keyword) => {
  const handles = new Set(removable(keyword.group.expression));
  if (handles.size === 0) {
    return [];
  }

  return [keyword.keywordNode, ...keyword.sourceNodes].flatMap((keywordNode) => {
    return schemasIn(keywordNode.children[1])
      .filter((schemaNode) => handles.has(handleOf(schemaNode)) && effectOf(document, keyword, handleOf(schemaNode)) === "none")
      .map((schemaNode) => ({ keywordNode, schemaNode }));
  });
};

/**
 * What an expression applies that it would be the same without, if the
 * schema does nothing. A schema in `any`, `one`, `not`, or a condition
 * decides what passes even if it's empty, and one for a property or an item
 * marks it.
 *
 * @type (expression: Expression) => string[]
 */
const removable = (expression) => {
  switch (expression.op) {
    case "apply":
      return [expression.schema];
    case "all":
      return expression.of.flatMap(removable);
    case "cases":
      return [...expression.cases.map(([, then]) => then), expression.otherwise]
        .flatMap((branch) => branch === null ? [] : removable(branch));
    case "typeSwitch":
    case "propertySwitch":
    case "keySwitch":
      return subexpressions(expression).flatMap(removable);
    default:
      return [];
  }
};

/**
 * What a schema in a keyword's value is applied by: what it refers to, if
 * it's a reference, and otherwise its location
 *
 * @type (node: JsonSchemaNode) => string
 */
const handleOf = (node) => node.type === "jref-reference" ? node.href : node.location;
