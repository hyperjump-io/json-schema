import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A property that a dependency in `dependentRequired`, or `dependencies` in
 * draft-04 through draft-07, requires, but that's already required, like `b`
 * in `"required": ["b"]` and `"dependentRequired": { "a": ["b"] }`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/required-dependent-property/
 */
declare const requiredDependentProperty: Plugin<JsonSchemaDocumentNode, void>;
export default requiredDependentProperty;
