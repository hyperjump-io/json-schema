import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `multipleOf: 1` where `type` allows numbers.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/multiple-of-one/
 */
declare const multipleOfOne: Plugin<JsonSchemaDocumentNode, void>;
export default multipleOfOne;
