import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A `default` value, or a value in `examples`, that isn't valid against the
 * schema it's in, or against a schema that gets it from one it applies, like
 * with `$ref`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/invalid-default-or-example/
 */
declare const invalidDefaultOrExample: Plugin<JsonSchemaDocumentNode, void>;
export default invalidDefaultOrExample;
