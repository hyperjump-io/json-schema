import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A keyword that nothing is valid against, so the schema it's in fails every
 * instance.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/keyword-allows-nothing/
 */
declare const keywordAllowsNothing: Plugin<JsonSchemaDocumentNode, void>;
export default keywordAllowsNothing;
