import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * An empty array where the specs say it can't be empty: `allOf`, `anyOf`,
 * `oneOf`, `prefixItems`, v1's `type` and `conditional`, and draft-04's
 * `required`, `enum`, and the arrays in `dependencies`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/empty-array/
 */
declare const emptyArray: Plugin<JsonSchemaDocumentNode, void>;
export default emptyArray;
