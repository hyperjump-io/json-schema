import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `type` in a `propertyNames` schema, or a keyword or value for something
 * that isn't a string. Property names are always strings.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/property-names-type/
 */
declare const propertyNamesType: Plugin<JsonSchemaDocumentNode, void>;
export default propertyNamesType;
