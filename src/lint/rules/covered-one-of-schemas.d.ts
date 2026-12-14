import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A schema in `oneOf` that allows nothing another schema in it doesn't, like
 * `"type": "integer"` next to `"type": "number"`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/covered-one-of-schemas/
 */
declare const coveredOneOfSchemas: Plugin<JsonSchemaDocumentNode, void>;
export default coveredOneOfSchemas;
