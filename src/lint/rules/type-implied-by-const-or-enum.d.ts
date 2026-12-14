import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `type` next to `const` or `enum` when it allows the `const` value or every
 * value in `enum`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/type-implied-by-const-or-enum/
 */
declare const typeImpliedByConstOrEnum: Plugin<JsonSchemaDocumentNode, void>;
export default typeImpliedByConstOrEnum;
