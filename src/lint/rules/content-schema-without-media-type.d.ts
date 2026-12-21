import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `contentSchema` without a sibling `contentMediaType`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/content-schema-without-media-type/
 */
declare const contentSchemaWithoutMediaType: Plugin<JsonSchemaDocumentNode, void>;
export default contentSchemaWithoutMediaType;
