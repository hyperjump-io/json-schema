import { visit } from "unist-util-visit";
import { normalizeIri, resolveIri } from "@hyperjump/uri";
import { schemaMediaType } from "./media-type-plugin.js";

/**
 * @import { MediaTypePlugin } from "@hyperjump/browser"
 * @import { IriReference } from "@hyperjump/uri"
 * @import { JsonSchemaDocumentNode } from "./schema-ast.d.ts"
 */

/**
 * For testing a format with references of its own, like OpenAPI's Reference
 * Objects: every object with a `$ref` in a value that isn't a schema, like
 * an `x-` keyword's, becomes a reference that isn't to a schema
 *
 * @type (tree: JsonSchemaDocumentNode) => void
 */
export const markOtherReferences = (tree) => {
  visit(tree, (node) => {
    if (!("jsonType" in node) || node.type !== "json" || node.jsonType !== "object") {
      return;
    }

    for (const property of node.children) {
      const [nameNode, valueNode] = property.children;
      if (nameNode.value === "$ref" && valueNode.type === "json" && valueNode.jsonType === "string") {
        Object.assign(node, { type: "reference", href: normalizeIri(resolveIri(/** @type IriReference */ (valueNode.value), tree.uri)), toSchema: false });
      }
    }
  });
};

/** {@link markOtherReferences} as a unified plugin, for after the resolver */
export const otherReferences = () => markOtherReferences;

/**
 * Schemas with {@link markOtherReferences}' references, for documents that
 * are retrieved
 *
 * @type MediaTypePlugin<JsonSchemaDocumentNode>
 */
export const otherReferencesMediaType = {
  mediaType: "application/other-references+json",
  extensions: [],
  parse: async (response, session) => {
    const document = /** @type JsonSchemaDocumentNode */ (await schemaMediaType.parse(response, session));
    markOtherReferences(document);
    return document;
  }
};
