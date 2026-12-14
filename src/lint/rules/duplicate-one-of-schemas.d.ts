import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A schema in `oneOf` that's the same as one before it.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/duplicate-one-of-schemas/
 */
declare const duplicateOneOfSchemas: Plugin<JsonSchemaDocumentNode, void>;
export default duplicateOneOfSchemas;
