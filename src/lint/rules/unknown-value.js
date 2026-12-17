import { instanceLintRule } from "../lint-rule.js";

/**
 * @import { JsonDocumentNode, JsonNode } from "@hyperjump/browser"
 * @import { VFile } from "vfile"
 */

/** @type import("unified-lint-rule").Plugin<JsonDocumentNode, void> */
const unknownValue = instanceLintRule({ origin: "json-schema-lint:unknown-value", url: "https://hyperjump.io/json-schema/linting/rules/unknown-value/" }, (tree, file) => {
  // A value that couldn't be parsed isn't `json`, and nothing evaluated it
  const root = tree.children[0];
  if (root?.type === "json") {
    check(/** @type JsonNode */ (root), file, true);
  }
});

/**
 * Report a node's properties and items that nothing evaluated, and its
 * descendants'
 *
 * @type (node: JsonNode, file: VFile, isRoot: boolean) => void
 */
const check = (node, file, isRoot) => {
  const evaluated = node.data?.evaluated;
  if (node.jsonType === "array") {
    node.children.forEach((item, index) => {
      if (evaluated !== undefined && !evaluated.has(index)) {
        file.message(`The schema doesn't describe item ${index}`, { ancestors: [item] });
      }
      check(item, file, false);
    });
  } else if (node.jsonType === "object") {
    for (const property of node.children) {
      const [nameNode, valueNode] = property.children;
      // The root's `$schema` names the instance's schema, as editors use it
      if (evaluated !== undefined && !evaluated.has(nameNode.value) && !(isRoot && nameNode.value === "$schema")) {
        file.message(`The schema doesn't describe '${nameNode.value}'`, { ancestors: [property] });
      }
      check(valueNode, file, false);
    }
  }
};

export default unknownValue;
