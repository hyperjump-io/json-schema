import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A schema that applies itself to the same value, directly or through other
 * schemas, like `{ "$ref": "#" }` or two definitions that are each a
 * reference to the other.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/schema-applies-itself/
 */
declare const schemaAppliesItself: Plugin<JsonSchemaDocumentNode, void>;
export default schemaAppliesItself;
