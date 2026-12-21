import type { Plugin } from "unified-lint-rule";
import type { JsonDocumentNode } from "@hyperjump/browser";

/**
 * A value of an instance that isn't in the format a schema it passes gives
 * it, where `format` doesn't assert, like in 2020-12. Only formats the
 * config defines are checked. A rule for instances.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/invalid-format/
 */
declare const invalidFormat: Plugin<JsonDocumentNode, void>;
export default invalidFormat;
