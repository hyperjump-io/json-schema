import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `then` or `else` without a sibling `if`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/then-else-without-if/
 */
declare const thenElseWithoutIf: Plugin<JsonSchemaDocumentNode, void>;
export default thenElseWithoutIf;
