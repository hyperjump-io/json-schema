import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A property that's required again where it's already required, like in
 * `dependentRequired`, `then`, or `anyOf`, or in `required` when the schema
 * `$ref` refers to requires it.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/redundant-required/
 */
declare const redundantRequired: Plugin<JsonSchemaDocumentNode, void>;
export default redundantRequired;
