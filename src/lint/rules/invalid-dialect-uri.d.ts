import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A v1 `$schema` with a fragment, even an empty one, or that isn't
 * normalized, like `HTTPS://json-schema.org/v1#`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/invalid-dialect-uri/
 */
declare const invalidDialectUri: Plugin<JsonSchemaDocumentNode, void>;
export default invalidDialectUri;
