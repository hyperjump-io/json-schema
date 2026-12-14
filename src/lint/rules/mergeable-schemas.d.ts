import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A schema whose keywords can be moved into the schema it's in without
 * changing what's valid, so wrapping it isn't needed: a schema in `allOf`, or
 * the one schema in an `anyOf` or `oneOf` with only one, which means the same
 * as `allOf` with it.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/mergeable-schemas/
 */
declare const mergeableSchemas: Plugin<JsonSchemaDocumentNode, void>;
export default mergeableSchemas;
