import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `exclusiveMaximum` without `maximum`, or `exclusiveMinimum` without
 * `minimum`, in draft-04, where they're booleans that make the limit next to
 * them exclusive.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/exclusive-limit-without-limit/
 */
declare const exclusiveLimitWithoutLimit: Plugin<JsonSchemaDocumentNode, void>;
export default exclusiveLimitWithoutLimit;
