import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `minimum` and `maximum` with the same value, where a `type` only
 * allows numbers, so that value is the only one that's valid.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/single-value-range/
 */
declare const singleValueRange: Plugin<JsonSchemaDocumentNode, void>;
export default singleValueRange;
