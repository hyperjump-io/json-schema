import { instanceLintRule } from "../lint-rule.js";

/**
 * @import { JsonDocumentNode, JsonNode, JsonPropertyNode } from "@hyperjump/browser"
 * @import { VFile } from "vfile"
 */

const deprecated = "https://json-schema.org/keyword/deprecated";

/** @type import("unified-lint-rule").Plugin<JsonDocumentNode, void> */
const deprecatedValue = instanceLintRule({ origin: "json-schema-lint:deprecated-value", url: "https://hyperjump.io/json-schema/linting/rules/deprecated-value/" }, (tree, file) => {
  // A value that couldn't be parsed isn't `json`, and nothing annotated it
  const root = tree.children[0];
  if (root?.type === "json") {
    check(/** @type JsonNode */ (root), undefined, file);
  }
});

/**
 * Report a value and its descendants that a schema deprecates. A
 * property's value is reported at the property's name, which editors
 * strike through.
 *
 * @type (node: JsonNode, property: JsonPropertyNode<unknown> | undefined, file: VFile) => void
 */
const check = (node, property, file) => {
  if (node.data?.annotations?.get(deprecated)?.includes(true)) {
    if (property === undefined) {
      file.message("This value is deprecated", { ancestors: [node] });
    } else {
      const nameNode = property.children[0];
      file.message(`'${nameNode.value}' is deprecated`, { ancestors: [property, nameNode] });
    }
  }

  if (node.jsonType === "array") {
    for (const item of node.children) {
      check(item, undefined, file);
    }
  } else if (node.jsonType === "object") {
    for (const child of node.children) {
      check(child.children[1], child, file);
    }
  }
};

export default deprecatedValue;
