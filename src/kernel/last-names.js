/**
 * @import { InstanceNode } from "./instance.js"
 */

/**
 * @typedef {{ duplicateNames?: true }} Marked
 */

/**
 * An instance where each object has a property name once, with the last
 * property that has it, which is the one `JSON.parse` keeps. Evaluating the
 * text then says what evaluating its value says.
 *
 * Browser's parser marks an object that has a name more than once, and
 * every array and object it's in, with `duplicateNames`. So an instance
 * without one, which is nearly every instance, is returned as it is, and
 * only the marked nodes are followed. Each is copied without the earlier
 * properties, because the tree is the caller's. Everything else is the
 * caller's nodes.
 *
 * With `sharingData`, a copy has the same `data` as the node it's a copy
 * of, so an annotation on the copy is on the caller's node too.
 *
 * @type (node: InstanceNode, sharingData: boolean) => InstanceNode
 */
export const withLastNames = (node, sharingData) => {
  if (/** @type Marked */ (node).duplicateNames !== true) {
    return node;
  }

  const container = /** @type {{ jsonType: "object" | "array"; children: any[]; data?: object }} */ (/** @type unknown */ (node));
  if (sharingData) {
    container.data ??= {};
  }

  if (container.jsonType === "array") {
    return /** @type InstanceNode */ (/** @type unknown */ ({
      ...container,
      children: container.children.map((item) => withLastNames(item, sharingData))
    }));
  }

  /** @type Map<string, number> */
  const last = new Map();
  for (let index = 0; index < container.children.length; index++) {
    last.set(container.children[index].children[0].value, index);
  }

  /** @type unknown[] */
  const children = [];
  for (let index = 0; index < container.children.length; index++) {
    const property = container.children[index];
    const [nameNode, valueNode] = property.children;
    if (last.get(nameNode.value) === index) {
      const value = withLastNames(valueNode, sharingData);
      children.push(value === valueNode ? property : { ...property, children: [nameNode, value] });
    }
  }

  return /** @type InstanceNode */ (/** @type unknown */ ({ ...container, children }));
};
