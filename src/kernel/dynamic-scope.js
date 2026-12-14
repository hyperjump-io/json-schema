/**
 * @import { Handle } from "./kernel.d.ts"
 */

/**
 * Add a resource's dynamic anchors to the dynamic scope. The outermost
 * schema with an anchor wins, so anchors that are already in scope aren't
 * replaced. The outer scope is reused if the resource doesn't add anything.
 *
 * @type (resourceAnchors: Record<string, Handle>, dynamicAnchors: Record<string, Handle> | undefined) => Record<string, Handle>
 */
export const addDynamicAnchors = (resourceAnchors, dynamicAnchors) => {
  if (dynamicAnchors === undefined) {
    return resourceAnchors;
  }

  for (const name in resourceAnchors) {
    if (!Object.hasOwn(dynamicAnchors, name)) {
      return { ...resourceAnchors, ...dynamicAnchors };
    }
  }

  return dynamicAnchors;
};

/**
 * The schema a dynamic anchor in the dynamic scope names. A name can be one
 * every object inherits, like `toString`, so only the scope's own count.
 *
 * @type (dynamicAnchors: Record<string, Handle> | undefined, name: string) => Handle | undefined
 */
export const dynamicAnchorIn = (dynamicAnchors, name) => {
  return dynamicAnchors !== undefined && Object.hasOwn(dynamicAnchors, name) ? dynamicAnchors[name] : undefined;
};
