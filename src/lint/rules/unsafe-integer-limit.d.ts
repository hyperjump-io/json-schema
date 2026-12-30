import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `maximum`, `minimum`, `exclusiveMaximum`, or `exclusiveMinimum` beyond
 * ±9,007,199,254,740,991 (2⁵³ - 1), where a `type` that has to pass allows
 * integers but not other numbers. An exclusive limit can be one more.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/unsafe-integer-limit/
 */
declare const unsafeIntegerLimit: Plugin<JsonSchemaDocumentNode, void>;
export default unsafeIntegerLimit;
