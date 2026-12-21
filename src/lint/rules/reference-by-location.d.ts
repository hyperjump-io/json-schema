import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A reference that finds a schema by where it is rather than by its
 * identifier: by its file, like `common.schema.json` for a file whose `$id`
 * is `https://example.com/common`, by a URL it was retrieved from that isn't
 * its `$id`, or by a JSON Pointer into an embedded resource, like
 * `#/$defs/embedded` for a schema with its own `$id`.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/reference-by-location/
 */
declare const referenceByLocation: Plugin<JsonSchemaDocumentNode, void>;
export default referenceByLocation;
