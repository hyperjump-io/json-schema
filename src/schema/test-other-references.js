import { visit } from "unist-util-visit";
import { normalizeIri, resolveIri } from "@hyperjump/uri";
import { schemaMediaType } from "./media-type-plugin.js";

/**
 * @import { MediaTypePlugin } from "@hyperjump/browser"
 * @import { IriReference, NormalizedIri } from "@hyperjump/uri"
 * @import { JsonSchemaDocumentNode, JsonSchemaNode } from "./schema-ast.d.ts"
 */

/**
 * For testing a format with references of its own, like OpenAPI's Reference
 * Objects: every object with a `$ref` in a value that isn't a schema, like
 * an `x-` keyword's, becomes a reference that isn't to a schema
 *
 * @type (tree: JsonSchemaDocumentNode) => void
 */
export const markOtherReferences = (tree) => {
  /** @type [node: JsonSchemaNode, parent: { children: unknown[] }, index: number, href: NormalizedIri][] */
  const found = [];
  visit(tree, (node, index, parent) => {
    if (!("jsonType" in node) || node.type !== "json" || node.jsonType !== "object" || parent === undefined || index === undefined) {
      return;
    }

    for (const property of node.children) {
      const [nameNode, valueNode] = property.children;
      if (nameNode.value === "$ref" && valueNode.type === "json" && valueNode.jsonType === "string") {
        const href = normalizeIri(resolveIri(/** @type IriReference */ (valueNode.value), tree.uri));
        found.push([/** @type JsonSchemaNode */ (node), parent, index, href]);
      }
    }
  });

  // Each one is in its object's place, after the walk, which reads the
  // parents' children
  for (const [node, parent, index, href] of found) {
    parent.children[index] = { type: "jref-reference", href, toSchema: false, children: [node], location: node.location, position: node.position };
  }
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
