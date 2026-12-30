import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A schema in `oneOf` that allows nothing another schema in it doesn't, like
 * `"type": "integer"` next to `"type": "number"`, or a copy.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/covered-one-of/
 */
declare const coveredOneOf: Plugin<JsonSchemaDocumentNode, void>;
export default coveredOneOf;
