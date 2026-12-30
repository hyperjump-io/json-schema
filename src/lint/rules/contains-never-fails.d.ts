import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `minContains: 0` next to `contains`, without `maxContains`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/contains-never-fails/
 */
declare const containsNeverFails: Plugin<JsonSchemaDocumentNode, void>;
export default containsNeverFails;
