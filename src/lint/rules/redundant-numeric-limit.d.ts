import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `maximum` and `exclusiveMaximum`, or `minimum` and `exclusiveMinimum`, in
 * the same schema, where one of them never fails on its own because the other
 * is tighter.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/redundant-numeric-limit/
 */
declare const redundantNumericLimit: Plugin<JsonSchemaDocumentNode, void>;
export default redundantNumericLimit;
