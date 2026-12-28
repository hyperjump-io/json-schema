import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A keyword or schema that could be removed without changing what's valid or
 * annotated, from what it lowers to, like `minLength: 0`,
 * `additionalProperties: true`, or `{}` in `allOf` or `then`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/no-effect/
 */
declare const noEffect: Plugin<JsonSchemaDocumentNode, void>;
export default noEffect;
