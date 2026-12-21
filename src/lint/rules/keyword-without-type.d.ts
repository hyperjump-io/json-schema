import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A keyword that applies only to one type of value, like `properties` to
 * objects or `minimum` to numbers, or a format that does, like `date` to
 * strings, where nothing says what type the value is.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/keyword-without-type/
 */
declare const keywordWithoutType: Plugin<JsonSchemaDocumentNode, void>;
export default keywordWithoutType;
