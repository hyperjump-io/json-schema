import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `readOnly` and `writeOnly` both `true` in the same schema.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/read-only-and-write-only/
 */
declare const readOnlyAndWriteOnly: Plugin<JsonSchemaDocumentNode, void>;
export default readOnlyAndWriteOnly;
