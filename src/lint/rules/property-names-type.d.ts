import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `type` in a `propertyNames` schema.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/property-names-type/
 */
declare const propertyNamesType: Plugin<JsonSchemaDocumentNode, void>;
export default propertyNamesType;
