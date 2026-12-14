import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A `const` value or a value in `enum` whose type the sibling `type` doesn't
 * allow, so it's never valid.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/const-or-enum-value-for-disallowed-type/
 */
declare const constOrEnumValueForDisallowedType: Plugin<JsonSchemaDocumentNode, void>;
export default constOrEnumValueForDisallowedType;
