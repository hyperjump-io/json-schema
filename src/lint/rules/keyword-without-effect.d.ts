import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A keyword that's the same as leaving it out, from what it lowers to.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/keyword-without-effect/
 */
declare const keywordWithoutEffect: Plugin<JsonSchemaDocumentNode, void>;
export default keywordWithoutEffect;
