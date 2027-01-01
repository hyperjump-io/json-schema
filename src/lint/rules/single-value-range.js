import { typeIsOf } from "../analysis.js";
import { boundsOf, tightestMax, tightestMin } from "../bounds.js";
import { lastInDocument } from "../document-order.js";
import { documentForLint } from "../document.js";
import { evaluatorForLint } from "../evaluate.js";
import { lintRule } from "../lint-rule.js";
import { typesInPlaceIn } from "../types-in-place.js";
import { findKeyword } from "../utilities.js";

/**
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 * @import { Dialect } from "../../dialect.d.ts"
 */

const keyword = "https://json-schema.org/keyword";
const constUri = `${keyword}/const`;
const enumUris = [`${keyword}/enum`, `${keyword}/draft-04/enum`];

/**
 * Limits are what `range` says (`boundsOf`), and `type` is a keyword that
 * lowers to `typeIs`, so no keyword is named, except the one it suggests
 * instead, in the dialect's own name. The `type`s that have to pass where the
 * limits apply count (`typesInPlaceIn`).
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const singleValueRange = lintRule({ origin: "json-schema-lint:single-value-range", url: "https://hyperjump.io/json-schema/linting/rules/single-value-range/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  const evaluator = evaluatorForLint(document);
  const typesInPlace = typesInPlaceIn(document);
  for (const [schemaNode, keywords] of document.schemas) {
    // With an exclusive limit, nothing is valid, which contradictory-limits reports
    const { number } = boundsOf(keywords);
    const min = tightestMin(number.min);
    const max = tightestMax(number.max);
    if (min === undefined || max === undefined || min.exclusive || max.exclusive || min.value !== max.value || min.keywordNode === max.keywordNode) {
      continue;
    }

    // Values of other types are valid, which `const` wouldn't allow
    const type = typeIsOf(typesInPlace(schemaNode).map(({ keyword }) => keyword));
    if (type === undefined || [...type.types].some((name) => name !== "number" && name !== "integer")) {
      continue;
    }

    // If another keyword rejects the value, nothing is valid, and that's the
    // problem
    const { value } = min;
    if (evaluator.schema(schemaNode, min.keywordNode.children[1]).valid === false) {
      continue;
    }

    const replacement = schemaNode.type === "json-schema" ? replacementIn(document.dialects.get(schemaNode.dialectUri)) : undefined;
    if (replacement === undefined || findKeyword(schemaNode, replacement.uri) !== undefined) {
      continue;
    }

    const written = replacement.uri === constUri ? value : `[${value}]`;
    file.message(`${min.label} and ${max.label} are both ${value}, so they can be '${replacement.name}': ${written} instead`, { ancestors: [lastInDocument(tree, [min.keywordNode, max.keywordNode])] });
  }
});

export default singleValueRange;

/**
 * The dialect's keyword for only one value, which is `enum` in draft-04,
 * because it doesn't have `const`
 *
 * @type (dialect: Dialect | undefined) => { name: string; uri: string } | undefined
 */
const replacementIn = (dialect) => {
  const names = Object.entries(dialect?.keywords ?? {});
  for (const replacementUri of [constUri, ...enumUris]) {
    const found = names.find(([, uri]) => uri === replacementUri);
    if (found !== undefined) {
      return { name: found[0], uri: replacementUri };
    }
  }
};
