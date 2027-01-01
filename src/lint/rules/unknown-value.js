import { closestName } from "../../schema/closest-keyword.js";
import { instanceLintRule } from "../lint-rule.js";

/**
 * @import { Node } from "unist"
 * @import { JsonDocumentNode, JsonNode } from "@hyperjump/browser"
 * @import { VFile } from "vfile"
 * @import { descriptions } from "../descriptions.js"
 */

/**
 * Annotating with the `evaluated` option says which properties and items
 * nothing evaluated. If there are any, `descriptions` has what the schemas
 * say about the objects and arrays they're in.
 *
 * @type import("unified-lint-rule").Plugin<JsonDocumentNode, void>
 */
const unknownValue = instanceLintRule({ origin: "json-schema-lint:unknown-value", url: "https://hyperjump.io/json-schema/linting/rules/unknown-value/", needs: ["evaluated"] }, async (tree, file) => {
  // A value that couldn't be parsed isn't `json`, and nothing evaluated it
  const root = /** @type JsonNode */ (tree.children[0]);
  if (root?.type !== "json") {
    return;
  }

  /** @type Unknown[] */
  const found = [];
  find(root, root, found);

  const compiled = file.data.jsonSchemaCompiled;
  const describe = found.length > 0 && compiled !== undefined
    ? (await import("../descriptions.js")).descriptions(compiled, root)
    : undefined;

  for (const unknown of found) {
    report(unknown, describe?.(unknown.node), file);
  }
});

/**
 * An object or array, and its properties or items that nothing evaluated, by
 * name or index
 *
 * @typedef {{ node: JsonNode; children: [string | number, Node][] }} Unknown
 */

/** @type (node: JsonNode, root: JsonNode, found: Unknown[]) => void */
const find = (node, root, found) => {
  const evaluated = node.data?.evaluated;
  /** @type Unknown["children"] */
  const children = [];

  if (node.jsonType === "array") {
    if (evaluated !== undefined) {
      node.children.forEach((item, index) => {
        if (!evaluated.has(index)) {
          children.push([index, item]);
        }
      });
    }
  } else if (node.jsonType === "object") {
    for (const property of node.children) {
      const name = property.children[0].value;
      // The root's `$schema` names the instance's schema, as editors use it
      if (evaluated !== undefined && !evaluated.has(name) && !(node === root && name === "$schema")) {
        children.push([name, property]);
      }
    }
  }

  if (children.length > 0) {
    found.push({ node, children });
  }

  if (node.jsonType === "array") {
    for (const item of node.children) {
      find(item, root, found);
    }
  } else if (node.jsonType === "object") {
    for (const property of node.children) {
      find(property.children[1], root, found);
    }
  }
};

/** @type (unknown: Unknown, description: ReturnType<ReturnType<typeof descriptions>> | undefined, file: VFile) => void */
const report = ({ node, children }, description, file) => {
  if (description?.isAnything || description?.isSpelledOut) {
    return;
  } else if (description?.hasChildren === false) {
    const what = node.jsonType === "array" ? "array's items" : "object's properties";
    file.message(`The schema doesn't describe this ${what}`, { ancestors: [node] });
    return;
  }

  for (const [name, child] of children) {
    const reason = typeof name === "number"
      ? `The schema doesn't describe item ${name}`
      : `The schema doesn't describe '${name}'${didYouMean(name, node, description?.propertyNames ?? [])}`;
    file.message(reason, { ancestors: [child] });
  }
};

/**
 * Suggests the property a name is most likely a misspelling of, if the
 * object doesn't have it. Most names are close to one of a letter or two.
 *
 * @type (name: string, node: JsonNode, propertyNames: string[]) => string
 */
const didYouMean = (name, node, propertyNames) => {
  if (name.length < 3 || node.jsonType !== "object") {
    return "";
  }

  const present = new Set(node.children.map((property) => property.children[0].value));
  const closest = closestName(name, propertyNames.filter((propertyName) => !present.has(propertyName)));
  return closest === undefined ? "" : `. Did you mean '${closest}'?`;
};

export default unknownValue;
