import { list } from "../list.js";
import { instanceLintRule } from "../lint-rule.js";

/**
 * @import { Node } from "unist"
 * @import { JsonDocumentNode, JsonNode, JsonPropertyNode } from "@hyperjump/browser"
 */

/**
 * Annotating with the `formats` option finds the values that aren't in a
 * format. One of them can be fine, like an IPv4 address where a schema
 * allows `ipv4` or `ipv6`, so if there are any, `failedFormats` says which
 * ones aren't.
 *
 * @type import("unified-lint-rule").Plugin<JsonDocumentNode, void>
 */
const invalidFormat = instanceLintRule({ origin: "json-schema-lint:invalid-format", url: "https://hyperjump.io/json-schema/linting/rules/invalid-format/", needs: ["formats"] }, async (tree, file) => {
  // A value that couldn't be parsed isn't `json`, and nothing annotated it
  const root = /** @type JsonNode */ (tree.children[0]);
  if (root?.type !== "json") {
    return;
  }

  /** @type NotInFormat[] */
  const found = [];
  find(root, found);

  const compiled = file.data.jsonSchemaCompiled;
  const failed = found.length > 0 && compiled !== undefined
    ? (await import("../failed-formats.js")).failedFormats(compiled, root)
    : undefined;

  for (const { node, property, names } of found) {
    const reported = failed === undefined ? names : [...failed.get(node) ?? []];
    if (reported.length > 0) {
      const what = property === undefined ? "value" : "property name";
      file.message(`The ${what} isn't a valid ${list(reported, "or")}`, { ancestors: property === undefined ? [node] : [property, node] });
    }
  }
});

/**
 * A value, or a property name with its property, that isn't in formats its
 * schemas give it
 *
 * @typedef {{ node: Node; property?: JsonPropertyNode<unknown>; names: string[] }} NotInFormat
 */

/** @type (node: JsonNode, found: NotInFormat[]) => void */
const find = (node, found) => {
  if (node.data?.invalidFormats !== undefined) {
    found.push({ node, names: node.data.invalidFormats });
  }

  if (node.jsonType === "array") {
    for (const item of node.children) {
      find(item, found);
    }
  } else if (node.jsonType === "object") {
    for (const property of node.children) {
      const [nameNode, valueNode] = property.children;
      if (nameNode.data?.invalidFormats !== undefined) {
        found.push({ node: nameNode, property, names: nameNode.data.invalidFormats });
      }
      find(valueNode, found);
    }
  }
};

export default invalidFormat;
