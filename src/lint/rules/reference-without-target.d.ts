import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A reference that doesn't find a schema: a file that doesn't exist, a JSON
 * Pointer or anchor that isn't in the document, or something that isn't a
 * schema.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/reference-without-target/
 */
declare const referenceWithoutTarget: Plugin<JsonSchemaDocumentNode, void>;
export default referenceWithoutTarget;
