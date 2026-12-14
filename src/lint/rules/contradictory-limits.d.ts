import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A lower limit above its upper limit, so no value of the type they limit is
 * valid.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/contradictory-limits/
 */
declare const contradictoryLimits: Plugin<JsonSchemaDocumentNode, void>;
export default contradictoryLimits;
