/**
 * @import { Node } from "unist"
 */

/**
 * @typedef {{ start: number; end: number }} Span
 */

/**
 * The spans of the nodes of a tree without positions
 *
 * @type WeakMap<Node, Map<Node, Span>>
 */
const spansByTree = new WeakMap();

/**
 * Where a node is in its document: from its start to its end in the text,
 * or, in a tree made from a value, which has no positions, in the order its
 * nodes are in. Either way, a node's span has the spans of what's in it.
 *
 * @type (tree: Node, node: Node) => Span | undefined
 */
export const spanOf = (tree, node) => {
  const start = node.position?.start.offset;
  const end = node.position?.end.offset;
  if (start !== undefined && end !== undefined) {
    return { start, end };
  } else if (/** @type {{ children?: Node[] }} */ (tree).children?.[0]?.position !== undefined) {
    // The document is text, so its order can't be compared with offsets
    return;
  }

  let spans = spansByTree.get(tree);
  if (spans === undefined) {
    spans = new Map();
    let next = 0;
    /** @type (node: Node) => void */
    const add = (node) => {
      const span = { start: next++, end: next };
      /** @type Map<Node, Span> */ (spans).set(node, span);
      for (const child of /** @type {{ children?: Node[] }} */ (node).children ?? []) {
        add(child);
      }
      span.end = next;
    };
    add(tree);
    spansByTree.set(tree, spans);
  }
  return spans.get(node);
};

/**
 * Nodes of a tree in the order they're in its document
 *
 * @type <N extends Node>(tree: Node, nodes: Iterable<N>) => N[]
 */
export const inDocumentOrder = (tree, nodes) => {
  /** @type (node: Node) => number */
  const startOf = (node) => /** @type Span */ (spanOf(tree, node)).start;
  return [...nodes].sort((a, b) => startOf(a) - startOf(b));
};

/**
 * The last of some nodes in the document, like keywords. A message about
 * all of them goes on it, because it's the one that contradicts the others.
 *
 * @type <N extends Node>(tree: Node, nodes: N[]) => N
 */
export const lastInDocument = (tree, nodes) => /** @type any */ (inDocumentOrder(tree, nodes).at(-1));
