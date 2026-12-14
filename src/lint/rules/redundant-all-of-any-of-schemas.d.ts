import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A schema in `allOf` or `anyOf` that another schema in it makes redundant,
 * so the keyword says the same without it.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/redundant-all-of-any-of-schemas/
 */
declare const redundantAllOfAnyOfSchemas: Plugin<JsonSchemaDocumentNode, void>;
export default redundantAllOfAnyOfSchemas;
