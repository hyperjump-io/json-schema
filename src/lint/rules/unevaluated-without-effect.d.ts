import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * An `unevaluatedProperties` or `unevaluatedItems` that never sees a property
 * or item that isn't evaluated, because the other keywords in its schema
 * evaluate every one whenever they pass, like `additionalProperties: false`
 * next to `unevaluatedProperties: false`, or an `allOf` schema with `items`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/unevaluated-without-effect/
 */
declare const unevaluatedWithoutEffect: Plugin<JsonSchemaDocumentNode, void>;
export default unevaluatedWithoutEffect;
