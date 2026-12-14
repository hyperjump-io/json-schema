import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `minContains` or `maxContains` without a sibling `contains`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/min-max-contains-without-contains/
 */
declare const minMaxContainsWithoutContains: Plugin<JsonSchemaDocumentNode, void>;
export default minMaxContainsWithoutContains;
