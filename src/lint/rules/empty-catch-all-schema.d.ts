import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A keyword that applies a schema with no effect to every property or item
 * that others don't, like `additionalProperties: true`, `items: {}`, or
 * `unevaluatedProperties: true`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/empty-catch-all-schema/
 */
declare const emptyCatchAllSchema: Plugin<JsonSchemaDocumentNode, void>;
export default emptyCatchAllSchema;
