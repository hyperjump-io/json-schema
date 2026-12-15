import type { Plugin } from "unified-lint-rule";
import type { JsonDocumentNode } from "@hyperjump/browser";

/**
 * A property of an instance that no schema it passes evaluates: one that
 * `unevaluatedProperties` would see. A rule for instances.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/unknown-property/
 */
declare const unknownProperty: Plugin<JsonDocumentNode, void>;
export default unknownProperty;
