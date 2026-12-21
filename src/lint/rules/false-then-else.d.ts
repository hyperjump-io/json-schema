import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `then` or `else` that allows nothing, where a simpler schema says the same
 * thing, or where nothing is valid.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/false-then-else/
 */
declare const falseThenElse: Plugin<JsonSchemaDocumentNode, void>;
export default falseThenElse;
