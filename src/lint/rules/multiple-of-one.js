import { operationsOf, typeIsOf } from "../analysis.js";
import { namesOf } from "../bounds.js";
import { documentForLint } from "../document.js";
import { lintRule } from "../lint-rule.js";
import { integerTypeIn, typesInPlaceIn } from "../types-in-place.js";

/**
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
 */

/**
 * `multipleOf: 1` is a keyword that lowers to `multipleOf` with a divisor
 * of 1 and nothing else, and `type` is a keyword that lowers to `typeIs`,
 * so no keyword is named. An integer `type` can be in any schema that has to
 * pass where the keyword applies (`typesInPlaceIn`).
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const multipleOfOne = lintRule({ origin: "json-schema-lint:multiple-of-one", url: "https://hyperjump.io/json-schema/linting/rules/multiple-of-one/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  const typesInPlace = typesInPlaceIn(document);
  for (const [schemaNode, keywords] of document.schemas) {
    for (const { keywordNode } of keywords.filter(isMultipleOfOne)) {
      const name = namesOf([keywordNode]);
      const integerType = integerTypeIn(typesInPlace(schemaNode));
      if (integerType !== undefined) {
        file.message(`${name}: 1 has no effect, because ${integerType} only allows integers`, { ancestors: [keywordNode] });
        continue;
      }

      // Without `type`, other types are valid, so it can't be replaced. A
      // `type` in another schema can be for other uses too.
      const type = typeIsOf(keywords);
      if (type?.types.has("number")) {
        const typeName = namesOf(type.keywords.map(({ keywordNode }) => keywordNode));
        file.message(`${name}: 1 only allows integers, which ${typeName} can say with 'integer' instead of 'number'`, { ancestors: [keywordNode] });
      }
    }
  }
});

export default multipleOfOne;

/** @type (keyword: LoweredKeyword) => boolean */
const isMultipleOfOne = ({ group }) => {
  const [operation, ...others] = operationsOf(group.expression);
  return operation?.op === "multipleOf" && operation.divisor === 1 && others.length === 0;
};
