import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A keyword that applies only to one type of value, like `minimum` to numbers
 * or `properties` to objects, where `type` doesn't allow that type, in the
 * same schema or another that has to pass.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/keyword-for-disallowed-type/
 */
declare const keywordForDisallowedType: Plugin<JsonSchemaDocumentNode, void>;
export default keywordForDisallowedType;
