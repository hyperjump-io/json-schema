import { getFragment, isIri, normalizeIri, toAbsoluteIri } from "@hyperjump/uri";
import { lintRule } from "../lint-rule.js";
import { canonicalDialectUri, visitDialectUris } from "../utilities.js";

/**
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 */

/** @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void> */
const inexactDialect = lintRule({ origin: "json-schema-lint:inexact-dialect", url: "https://hyperjump.io/json-schema/linting/rules/inexact-dialect/" }, (tree, file) => {
  visitDialectUris(tree, (valueNode) => {
    // One that isn't an IRI isn't a dialect, which is a problem with the
    // schema
    if (!isIri(valueNode.value)) {
      return;
    }

    const normalized = normalizeIri(valueNode.value);
    const absolute = toAbsoluteIri(normalized);
    const fragment = getFragment(normalized);
    const expected = canonicalDialectUri(absolute) ?? (fragment ? absolute : normalized);
    if (valueNode.value !== expected) {
      file.message(`'$schema' might not be recognized, because the dialect's URI is '${expected}'`, { ancestors: [valueNode] });
    }
  });
});

export default inexactDialect;
