import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A value in `enum` that's equal to one before it.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/duplicate-enum-values/
 */
declare const duplicateEnumValues: Plugin<JsonSchemaDocumentNode, void>;
export default duplicateEnumValues;
