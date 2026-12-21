import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A property in `required` that no schema that can apply to the same object
 * defines, in `properties` or `patternProperties`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/required-property-not-defined/
 */
declare const requiredPropertyNotDefined: Plugin<JsonSchemaDocumentNode, void>;
export default requiredPropertyNotDefined;
