import type { Plugin } from "unified-lint-rule";
import type { JsonDocumentNode } from "@hyperjump/browser";

/**
 * A property or item of an instance that no schema it passes evaluates:
 * one that `unevaluatedProperties` or `unevaluatedItems` would see. A rule
 * for instances.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/unknown-value/
 */
declare const unknownValue: Plugin<JsonDocumentNode, void>;
export default unknownValue;
