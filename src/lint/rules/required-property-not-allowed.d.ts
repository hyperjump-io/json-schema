import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A required property that the same schema doesn't allow, so no object is
 * valid.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/required-property-not-allowed/
 */
declare const requiredPropertyNotAllowed: Plugin<JsonSchemaDocumentNode, void>;
export default requiredPropertyNotAllowed;
