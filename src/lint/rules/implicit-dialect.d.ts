import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A root schema without `$schema` whose dialect came from somewhere else: the
 * `dialectUri` option of `jsonSchemaResolve`, such as a `schema` media type
 * parameter, or the `defaultDialects` config.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/implicit-dialect/
 */
declare const implicitDialect: Plugin<JsonSchemaDocumentNode, void>;
export default implicitDialect;
