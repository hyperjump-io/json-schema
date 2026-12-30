import { boundsOf, namesOf } from "../bounds.js";
import { documentForLint } from "../document.js";
import { lintRule } from "../lint-rule.js";
import { integerTypeIn, typesInPlaceIn } from "../types-in-place.js";

/**
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 * @import { Bound } from "../bounds.js"
 */

/**
 * Limits are what `range` says (`boundsOf`), and `type` is a keyword that
 * lowers to `typeIs`, so no keyword is named. The `type`s that have to pass
 * where the limit applies count (`typesInPlaceIn`).
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const unsafeIntegerLimit = lintRule({ origin: "json-schema-lint:unsafe-integer-limit", url: "https://hyperjump.io/json-schema/linting/rules/unsafe-integer-limit/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  const typesInPlace = typesInPlaceIn(document);
  for (const [schemaNode, keywords] of document.schemas) {
    const { number } = boundsOf(keywords);
    const unsafe = [...number.max, ...number.min].filter(isUnsafe);
    if (unsafe.length === 0 || integerTypeIn(typesInPlace(schemaNode)) === undefined) {
      continue;
    }

    for (const { limitNodes, keywordNode } of unsafe) {
      file.message(`${namesOf(limitNodes)} is beyond ±${Number.MAX_SAFE_INTEGER}, so implementations that use doubles might compare it inexactly`, { ancestors: [keywordNode] });
    }
  }
});

export default unsafeIntegerLimit;

/**
 * Whether an integer past a limit can round to one the limit allows, or the
 * other way around. Everything past 2^53 rounds to at least 2^53, so an
 * exclusive limit of 2^53 is still exact.
 *
 * @type (bound: Bound) => boolean
 */
const isUnsafe = ({ value, exclusive }) => Math.abs(value) > Number.MAX_SAFE_INTEGER + (exclusive ? 1 : 0);
