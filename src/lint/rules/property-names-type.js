import { isErrorNode } from "../../keywords/checks.js";
import { isReferenceSchema } from "../../schema/schema-nodes.js";
import { formatOfKeyword, keywordAppliesTo, operationsOf, typeIsOf } from "../analysis.js";
import { schemasIn } from "../applied.js";
import { nameInPlace } from "../bounds.js";
import { valuesOf } from "../const-or-enum-keywords.js";
import { documentForLint } from "../document.js";
import { keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";
import { plurals, typeDescriptions } from "../type-names.js";
import { typesInPlaceIn } from "../types-in-place.js";

/**
 * @import { Node } from "unist"
 * @import { Expression } from "../../kernel/kernel.d.ts"
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
 */

/**
 * A schema for property names is one `eachPropertyName` applies, and the
 * schemas written in it that apply to the same name, like the ones in
 * `allOf` and `anyOf`. A schema that's referenced might apply to other values
 * too, so only a `type` that rejects every name is reported, where it's
 * referenced. What other rules report because of a `type` isn't reported
 * again.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const propertyNamesType = lintRule({ origin: "json-schema-lint:property-names-type", url: "https://hyperjump.io/json-schema/linting/rules/property-names-type/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  /** @type Map<string, LoweredKeyword[]> */
  const schemas = new Map([...document.schemas].map(([schemaNode, keywords]) => [schemaNode.location, keywords]));
  /** @type Map<string, JsonSchemaNode> */
  const schemaNodes = new Map([...document.schemas.keys()].map((schemaNode) => [schemaNode.location, schemaNode]));
  const typesInPlace = typesInPlaceIn(document);

  /** @type Set<JsonSchemaNode> */
  const checked = new Set();

  // `branch` is the name of the closest schema that doesn't have to match,
  // like "'anyOf/0'"
  /** @type (keyword: LoweredKeyword, expression: Expression, propertyNames: string, index?: number, branch?: string, canReport?: boolean) => void */
  const checkApplied = (keyword, expression, propertyNames, index, branch, canReport = true) => {
    if (expression.op !== "apply") {
      return;
    }

    const schemaNode = schemaNodes.get(expression.schema);
    if (schemaNode === undefined) {
      return;
    }

    const valueNode = /** @type JsonSchemaKeywordNode["children"][1] */ (keyword.keywordNode.children[1]);
    const written = schemasIn(valueNode);
    if (written.includes(schemaNode)) {
      checkSchema(schemaNode, propertyNames, branch);
      return;
    }

    if (!canReport) {
      return;
    }

    const rejecting = keywordsThatMustPass(schemaNode, document.schemas.get(schemaNode) ?? [], schemas)
      .find(({ keyword }) => typeIsOf([keyword])?.types.has("string") === false);
    if (rejecting !== undefined) {
      // In draft-04 through draft-07, a schema with `$ref` is the reference
      const reference = index === undefined ? written[0] : written[index];
      const node = reference !== undefined && isReferenceSchema(reference) ? reference : keyword.keywordNode;
      const name = nameInPlace({ keyword: rejecting.keyword, schema: rejecting.schema });
      const applying = node === keyword.keywordNode ? keyword.keywordNode.children[0].value : "$ref";
      file.message(`${name} in '${applying}' doesn't allow strings, so ${noNameIsValid(branch)}`, { ancestors: [/** @type Node */ (node)] });
    }
  };

  /** @type (schemaNode: JsonSchemaNode, propertyNames: string, branch?: string) => void */
  const checkSchema = (schemaNode, propertyNames, branch) => {
    if (checked.has(schemaNode)) {
      return;
    }
    checked.add(schemaNode);

    const keywords = document.schemas.get(schemaNode) ?? [];
    const ownTypes = typeIsOf(keywords)?.keywords ?? [];
    const allowed = typeIsOf(typesInPlace(schemaNode).map(({ keyword }) => keyword))?.types;
    const allowsStrings = allowed?.has("string") ?? true;

    // If they all allow strings, each has no effect. If not, the ones that don't are why.
    for (const { keywordNode, types } of ownTypes) {
      const name = keywordNode.children[0].value;
      if (allowsStrings) {
        file.message(`'${name}' has no effect in '${propertyNames}', because property names are always strings`, { ancestors: [keywordNode] });
      } else if (!types.has("string")) {
        file.message(`'${name}' doesn't allow strings, so ${noNameIsValid(branch)}`, { ancestors: [keywordNode] });
      }
    }

    if (allowsStrings && schemaNode.jsonType === "object") {
      /** @type (type: string) => boolean */
      const isAllowed = (type) => allowed === undefined || [...allowed].some((name) => name === type || (name === "integer" && type === "number"));

      for (const keywordNode of /** @type JsonSchemaKeywordNode[] */ (schemaNode.children)) {
        const applies = keywordAppliesTo(document, keywords, keywordNode);
        if (applies.length > 0 && !applies.includes("string") && applies.some(isAllowed)) {
          const format = formatOfKeyword(keywords, keywordNode);
          const label = format === undefined ? `'${keywordNode.children[0].value}'` : `The '${format}' format`;
          const types = applies.map((type) => plurals[type]).join(" or ");
          file.message(`${label} has no effect in '${propertyNames}', because it applies only to ${types}, and property names are always strings`, { ancestors: [keywordNode] });
        }
      }

      for (const keyword of keywords) {
        const values = valuesOf(keyword);
        for (const valueNode of values?.valueNodes.filter((node) => !isErrorNode(node)) ?? []) {
          const type = /** @type string */ (/** @type any */ (valueNode).jsonType);
          if (type === "string" || !isAllowed(type)) {
            continue;
          }

          const value = values?.isConst ? `The '${keyword.keywordNode.children[0].value}' value` : "This value";
          const result = values?.isConst ? (branch === undefined ? "no property name is valid" : `${branch} never matches`) : "it never matches";
          file.message(`${value} is ${typeDescriptions[type]}, but property names are always strings, so ${result}`, { ancestors: [valueNode] });
        }
      }
    }

    // `contradictory-types` reports types that allow nothing together
    const canReport = allowed?.size !== 0 && !ownTypes.some(({ types }) => !types.has("string"));
    for (const keyword of keywords) {
      const { expression } = keyword.group;
      if (expression.op === "any" || expression.op === "one") {
        expression.of.forEach((of, index) => {
          checkApplied(keyword, of, propertyNames, index, `'${keyword.keywordNode.children[0].value}/${index}'`, canReport);
        });
      } else {
        const isList = expression.op === "all";
        operationsOf(expression).forEach((of, index) => {
          checkApplied(keyword, of, propertyNames, isList ? index : undefined, branch, canReport);
        });
      }
    }
  };

  for (const keywords of document.schemas.values()) {
    for (const keyword of keywords) {
      for (const operation of operationsOf(keyword.group.expression)) {
        if (operation.op === "eachPropertyName") {
          checkApplied(keyword, operation.of, keyword.keywordNode.children[0].value);
        }
      }
    }
  }
});

export default propertyNamesType;

/** @type (branch?: string) => string */
const noNameIsValid = (branch) => {
  return branch === undefined ? "no property name is valid, and only objects without properties are" : `${branch} never matches`;
};
