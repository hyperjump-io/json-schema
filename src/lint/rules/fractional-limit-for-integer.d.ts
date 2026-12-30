import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `maximum`, `minimum`, `exclusiveMaximum`, `exclusiveMinimum`, or
 * `multipleOf` that isn't an integer, where a `type` that has to pass allows integers but not other
 * numbers.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/fractional-limit-for-integer/
 */
declare const fractionalLimitForInteger: Plugin<JsonSchemaDocumentNode, void>;
export default fractionalLimitForInteger;
