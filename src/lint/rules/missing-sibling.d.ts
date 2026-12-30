import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A keyword that has no effect without another one next to it, like `then`
 * without `if`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/missing-sibling/
 */
declare const missingSibling: Plugin<JsonSchemaDocumentNode, void>;
export default missingSibling;
