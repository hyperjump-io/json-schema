import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `if` without a sibling `then` or `else`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/if-without-then-else/
 */
declare const ifWithoutThenElse: Plugin<JsonSchemaDocumentNode, void>;
export default ifWithoutThenElse;
