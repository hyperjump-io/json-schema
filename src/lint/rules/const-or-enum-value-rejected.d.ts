import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A value in `enum` that a keyword next to it rejects, like `5` in `enum:
 * [10, 5]` next to `multipleOf: 2`, so it's never valid, or a `const` value
 * that one rejects, so nothing is valid.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/const-or-enum-value-rejected/
 */
declare const constOrEnumValueRejected: Plugin<JsonSchemaDocumentNode, void>;
export default constOrEnumValueRejected;
