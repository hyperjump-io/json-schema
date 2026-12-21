import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A keyword that applies only to one type of value, like `minimum` to numbers
 * or `properties` to objects, in a schema whose `type` doesn't allow that
 * type.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/keyword-for-disallowed-type/
 */
declare const keywordForDisallowedType: Plugin<JsonSchemaDocumentNode, void>;
export default keywordForDisallowedType;
