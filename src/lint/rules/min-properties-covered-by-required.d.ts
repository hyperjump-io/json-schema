import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `minProperties` that's no more than the number of properties the schema's
 * other keywords already require.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/min-properties-covered-by-required/
 */
declare const minPropertiesCoveredByRequired: Plugin<JsonSchemaDocumentNode, void>;
export default minPropertiesCoveredByRequired;
