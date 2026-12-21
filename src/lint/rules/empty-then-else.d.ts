import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `then` or `else` that every value is valid against and that does nothing
 * else: no annotations, and nothing marked as evaluated, like `true`, `{}`, a
 * schema with nothing but `$comment`, or one whose keywords do nothing, like
 * `properties: {}`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/empty-then-else/
 */
declare const emptyThenElse: Plugin<JsonSchemaDocumentNode, void>;
export default emptyThenElse;
