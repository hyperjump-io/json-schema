import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A schema in `allOf` or `anyOf` that's the same as one before it.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/duplicate-all-of-any-of-schemas/
 */
declare const duplicateAllOfAnyOfSchemas: Plugin<JsonSchemaDocumentNode, void>;
export default duplicateAllOfAnyOfSchemas;
