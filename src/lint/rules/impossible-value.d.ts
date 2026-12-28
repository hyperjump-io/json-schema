import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A `const` value or a value in `enum` that can never be valid, because `type`
 * doesn't allow it or another keyword rejects it, like `5` in `enum: [10, 5]`
 * next to `multipleOf: 2`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/impossible-value/
 */
declare const impossibleValue: Plugin<JsonSchemaDocumentNode, void>;
export default impossibleValue;
