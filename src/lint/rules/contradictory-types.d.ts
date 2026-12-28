import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * Types that have to be allowed together but have none in common, so nothing
 * is valid.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/contradictory-types/
 */
declare const contradictoryTypes: Plugin<JsonSchemaDocumentNode, void>;
export default contradictoryTypes;
