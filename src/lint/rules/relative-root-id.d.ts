import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A relative `$id` (`id` in draft-04) on the root schema of a document, like
 * `/user` or `user.schema.json`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/relative-root-id/
 */
declare const relativeRootId: Plugin<JsonSchemaDocumentNode, void>;
export default relativeRootId;
