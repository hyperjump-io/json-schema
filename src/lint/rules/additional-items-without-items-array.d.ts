import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `additionalItems` without a sibling `items` that's an array of schemas.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/additional-items-without-items-array/
 */
declare const additionalItemsWithoutItemsArray: Plugin<JsonSchemaDocumentNode, void>;
export default additionalItemsWithoutItemsArray;
