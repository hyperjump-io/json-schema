import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A property next to `$ref` in draft-04 through draft-07.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/ignored-ref-siblings/
 */
declare const ignoredRefSiblings: Plugin<JsonSchemaDocumentNode, void>;
export default ignoredRefSiblings;
