import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A keyword next to `const` or `enum` that allows the `const` value or every
 * value in `enum`, like `minLength: 3` next to `enum: ["one", "two"]`, so it
 * has no effect.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/keyword-implied-by-const-or-enum/
 */
declare const keywordImpliedByConstOrEnum: Plugin<JsonSchemaDocumentNode, void>;
export default keywordImpliedByConstOrEnum;
