import type { Plugin } from "unified-lint-rule";
import type { JsonDocumentNode } from "@hyperjump/browser";

/**
 * A value of an instance that a schema it passes says is `deprecated`. A
 * property is reported at its name. A rule for instances.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/deprecated-value/
 */
declare const deprecatedValue: Plugin<JsonDocumentNode, void>;
export default deprecatedValue;
