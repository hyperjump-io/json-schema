import { leastIntegerMultiple } from "../../kernel/limits.js";
import { operationsOf } from "../analysis.js";
import { boundsOf, namesOf } from "../bounds.js";
import { documentForLint } from "../document.js";
import { lintRule } from "../lint-rule.js";
import { integerTypeIn, typesInPlaceIn } from "../types-in-place.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode } from "../../schema/schema-ast.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
 */

/**
 * Limits are what `range` says (`boundsOf`), and `type` is a keyword that
 * lowers to `typeIs`, so no keyword is named. The `type`s that have to pass
 * where the limit applies count (`typesInPlaceIn`). A limit rounds to the
 * integer it's the same as, toward what it allows, and an exclusive one is
 * then the same as an inclusive one, including draft-04's. The integers that
 * are multiples of a `multipleOf` are the multiples of the first of them,
 * which is all of them if that's 1.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const fractionalLimitForInteger = lintRule({ origin: "json-schema-lint:fractional-limit-for-integer", url: "https://hyperjump.io/json-schema/linting/rules/fractional-limit-for-integer/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  const typesInPlace = typesInPlaceIn(document);
  for (const [schemaNode, keywords] of document.schemas) {
    const { number } = boundsOf(keywords);
    const fractionalMultiples = keywords.flatMap(fractionalMultiple);
    const isFractional = fractionalMultiples.length > 0 || [...number.max, ...number.min].some(({ value }) => !Number.isInteger(value));
    const typeName = isFractional ? integerTypeIn(typesInPlace(schemaNode)) : undefined;
    if (typeName === undefined) {
      continue;
    }

    for (const [bounds, round] of /** @type const */ ([[number.max, Math.floor], [number.min, Math.ceil]])) {
      for (const bound of bounds) {
        if (Number.isInteger(bound.value)) {
          continue;
        }

        // An exclusive limit that isn't an integer allows the integer it rounds to
        const integer = round(bound.value);
        const sameAs = bound.exclusive ? `an inclusive limit of ${integer}` : `${integer}`;
        file.message(`${namesOf(bound.limitNodes)} isn't an integer, but ${typeName} only allows integers, so it's the same as ${sameAs}`, { ancestors: [bound.keywordNode] });
      }
    }

    for (const { divisor, keywordNode } of fractionalMultiples) {
      const integer = leastIntegerMultiple(divisor);
      const result = integer === 1n ? "it has no effect" : `it's the same as ${integer}`;
      file.message(`${namesOf([keywordNode])} isn't an integer, but ${typeName} only allows integers, so ${result}`, { ancestors: [keywordNode] });
    }
  }
});

export default fractionalLimitForInteger;

/**
 * What a keyword requires a multiple of, if that's all it does and it isn't
 * an integer
 *
 * @type (keyword: LoweredKeyword) => { divisor: number; keywordNode: JsonSchemaKeywordNode }[]
 */
const fractionalMultiple = ({ group, keywordNode }) => {
  const [operation, ...others] = operationsOf(group.expression);
  return operation?.op === "multipleOf" && others.length === 0 && !Number.isInteger(operation.divisor)
    ? [{ divisor: operation.divisor, keywordNode }]
    : [];
};
