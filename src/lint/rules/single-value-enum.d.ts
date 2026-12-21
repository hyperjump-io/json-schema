import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `enum` with only one value, like `["foo"]`, which `const: "foo"` says more
 * directly.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/single-value-enum/
 */
declare const singleValueEnum: Plugin<JsonSchemaDocumentNode, void>;
export default singleValueEnum;
