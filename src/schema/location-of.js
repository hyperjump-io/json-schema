import { noUrl } from "../identifiers.js";

/**
 * The URI of the value a node is, or of a property's value. A property name
 * has none, and neither does a node of a tree that has no URL.
 *
 * @type (node: unknown) => string | undefined
 */
export const locationOf = (node) => {
  /** @type any */
  const any = node;
  const location = any?.location ?? any?.children?.[1]?.location;
  return typeof location === "string" && !location.startsWith(`${noUrl}#`) ? location : undefined;
};
