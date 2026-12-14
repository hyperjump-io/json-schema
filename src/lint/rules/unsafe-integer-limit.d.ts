import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `maximum`, `minimum`, `exclusiveMaximum`, or `exclusiveMinimum` beyond
 * ±9,007,199,254,740,991 (2⁵³ - 1), where `type` allows integers but not
 * other numbers.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/unsafe-integer-limit/
 */
declare const unsafeIntegerLimit: Plugin<JsonSchemaDocumentNode, void>;
export default unsafeIntegerLimit;
