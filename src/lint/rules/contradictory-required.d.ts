import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A required property that isn't allowed, so no object is valid. If it's only
 * required sometimes, like in `dependentRequired`, `then`, or `anyOf`, no
 * object is valid when it is.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/contradictory-required/
 */
declare const contradictoryRequired: Plugin<JsonSchemaDocumentNode, void>;
export default contradictoryRequired;
