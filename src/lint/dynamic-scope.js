/**
 * @import { JsonSchemaDocumentNode } from "../schema/schema-ast.d.ts"
 */

/**
 * The resources in a document that add to the dynamic scope, by URI: the
 * ones with a dynamic anchor. A schema in one of them is evaluated with its
 * anchors in scope, so a schema that reads the dynamic scope can have one
 * result applied through it and another applied through something else.
 *
 * @type (tree: JsonSchemaDocumentNode) => Set<string>
 */
export const dynamicResources = (tree) => {
  return new Set(Object.keys(tree.embedded).filter((uri) => Object.keys(tree.embedded[uri].dynamicAnchors).length > 0));
};

/**
 * The URI of the resource a schema is in, from its location
 *
 * @type (location: string) => string
 */
export const resourceOf = (location) => {
  const fragment = location.indexOf("#");
  return fragment === -1 ? location : location.slice(0, fragment);
};
