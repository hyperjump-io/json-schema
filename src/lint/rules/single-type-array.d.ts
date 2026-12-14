import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `type` that's an array of one type, like `["string"]`, which is the same as
 * the type on its own, `"string"`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/single-type-array/
 */
declare const singleTypeArray: Plugin<JsonSchemaDocumentNode, void>;
export default singleTypeArray;
