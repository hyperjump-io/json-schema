import { jsonPointerGet } from "@hyperjump/browser";
import { EXIT, visit } from "unist-util-visit";

/**
 * @import { Node } from "unist"
 * @import { JsonSchemaNode } from "../schema/schema-ast.d.ts"
 * @import { LintDocument } from "./document.d.ts"
 */

/**
 * The schemas something refers to, or could by a name: what each static
 * reference in a document and the documents it reaches finds, the root of
 * each resource in the document (`$id`), and what each of their anchors and
 * dynamic anchors is on. Without one of them, a reference to it finds
 * nothing.
 *
 * @type (document: LintDocument) => Set<Node>
 */
export const referableSchemas = ({ tree, found }) => {
  /** @type Set<Node> */
  const referable = new Set();
  for (const result of found.values()) {
    if (result.status === "found") {
      referable.add(result.node);
    }
  }
  for (const resource of Object.values(tree.embedded)) {
    const root = /** @type JsonSchemaNode */ (resource.children[0]);
    referable.add(root);
    for (const pointer of [...Object.values(resource.anchors), ...Object.values(resource.dynamicAnchors)]) {
      const anchored = jsonPointerGet(pointer, root);
      if (anchored !== undefined) {
        referable.add(anchored);
      }
    }
  }
  return referable;
};

/**
 * Whether a node or anything in it is one of some nodes
 *
 * @type (node: Node, nodes: ReadonlySet<Node>) => boolean
 */
export const hasAny = (node, nodes) => {
  let result = false;
  visit(node, (each) => {
    if (nodes.has(each)) {
      result = true;
      return EXIT;
    }
  });
  return result;
};
