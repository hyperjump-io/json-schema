import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `readOnly` and `writeOnly` both `true` for the same value, in one schema
 * or in schemas that have to pass together, like with `allOf` and `$ref`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/read-only-and-write-only/
 */
declare const readOnlyAndWriteOnly: Plugin<JsonSchemaDocumentNode, void>;
export default readOnlyAndWriteOnly;
