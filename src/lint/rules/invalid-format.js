import { instanceLintRule } from "../lint-rule.js";

/**
 * @import { JsonDocumentNode, JsonNode } from "@hyperjump/browser"
 * @import { VFile } from "vfile"
 */

/** @type import("unified-lint-rule").Plugin<JsonDocumentNode, void> */
const invalidFormat = instanceLintRule({ origin: "json-schema-lint:invalid-format", url: "https://hyperjump.io/json-schema/linting/rules/invalid-format/" }, (tree, file) => {
  // A value that couldn't be parsed isn't `json`, and nothing annotated it
  const root = tree.children[0];
  if (root?.type === "json") {
    check(/** @type JsonNode */ (root), file);
  }
});

/**
 * Report a value and the values in it that aren't in a format a schema
 * says they're in. Annotating with the `formats` option found them.
 *
 * @type (node: JsonNode, file: VFile) => void
 */
const check = (node, file) => {
  for (const name of node.data?.invalidFormats ?? []) {
    file.message(`'format' says this is ${name}, but it isn't`, { ancestors: [node] });
  }

  if (node.jsonType === "array") {
    for (const item of node.children) {
      check(item, file);
    }
  } else if (node.jsonType === "object") {
    for (const property of node.children) {
      check(property.children[1], file);
    }
  }
};

export default invalidFormat;
