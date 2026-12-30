import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A limit, like `maximum` or `minLength`, that never fails on its own because
 * another is tighter, or because other keywords already require or allow as
 * many items or properties. They can be in the same schema or one that has to
 * pass with it, like the one `$ref` refers to.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/redundant-limit/
 */
declare const redundantLimit: Plugin<JsonSchemaDocumentNode, void>;
export default redundantLimit;
