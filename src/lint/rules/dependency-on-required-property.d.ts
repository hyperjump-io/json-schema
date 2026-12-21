import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A dependency on a property that's already required, in `dependentRequired`,
 * `dependentSchemas`, or `dependencies` (draft-04 through draft-07).
 *
 * @see https://hyperjump.io/json-schema/linting/rules/dependency-on-required-property/
 */
declare const dependencyOnRequiredProperty: Plugin<JsonSchemaDocumentNode, void>;
export default dependencyOnRequiredProperty;
