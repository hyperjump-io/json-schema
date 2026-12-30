import { typeIsOf } from "../analysis.js";
import { boundsOf, namesOf } from "../bounds.js";
import { documentForLint } from "../document.js";
import { lintRule } from "../lint-rule.js";
import { typesInPlaceIn } from "../types-in-place.js";

/**
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 * @import { TypeInPlace } from "../types-in-place.js"
 */

/**
 * Limits are what `range` says (`boundsOf`), and `type` is a keyword that
 * lowers to `typeIs`, so no keyword is named. The `type`s that have to pass
 * where the limit applies count (`typesInPlaceIn`). A limit rounds to the integer
 * it's the same as, toward what it allows, and an exclusive one is then the
 * same as an inclusive one, including draft-04's.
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
    const isFractional = [...number.max, ...number.min].some(({ value }) => !Number.isInteger(value));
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
  }
});

export default fractionalLimitForInteger;

/**
 * What a message calls the `type` that doesn't allow numbers that aren't
 * integers, if integers are allowed. The schema's own comes first, because
 * it's easier to follow.
 *
 * @type (types: TypeInPlace[]) => string | undefined
 */
const integerTypeIn = (types) => {
  if (!typeIsOf(types.map(({ keyword }) => keyword))?.types.has("integer")) {
    return;
  }

  const integerTypes = types.filter(({ keyword }) => !typeIsOf([keyword])?.types.has("number"));
  return (integerTypes.find(({ isOwn }) => isOwn) ?? integerTypes[0])?.name;
};
