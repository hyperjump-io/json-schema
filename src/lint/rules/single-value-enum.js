import { visit } from "unist-util-visit";
import { documentForLint } from "../document.js";
import { lintRule } from "../lint-rule.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode } from "../../schema/schema-ast.d.ts"
 */

const enumUris = new Set(["enum", "draft-04/enum"].map((name) => `https://json-schema.org/keyword/${name}`));
const constUri = "https://json-schema.org/keyword/const";

/** @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void> */
const singleValueEnum = lintRule({ origin: "json-schema-lint:single-value-enum", url: "https://hyperjump.io/json-schema/linting/rules/single-value-enum/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  /** @type [JsonSchemaKeywordNode, string][] */
  const found = [];
  visit(tree, "json-schema", (schemaNode) => {
    if (schemaNode.type !== "json-schema" || schemaNode.jsonType !== "object") {
      return;
    }

    const keywordNodes = /** @type JsonSchemaKeywordNode[] */ (schemaNode.children);
    // Next to `const`, using `const` instead isn't possible
    if (keywordNodes.some((keywordNode) => keywordNode.keywordUri === constUri)) {
      return;
    }

    for (const keywordNode of keywordNodes) {
      const valueNode = keywordNode.children[1];
      if (enumUris.has(keywordNode.keywordUri) && valueNode.jsonType === "array" && valueNode.children.length === 1) {
        found.push([keywordNode, schemaNode.dialectUri]);
      }
    }
  });

  for (const [keywordNode, dialectUri] of found) {
    const dialect = document.dialects.get(dialectUri);
    if (dialect === undefined) {
      continue;
    }

    // Draft-04 doesn't have `const`
    const { keywords } = dialect;
    const constName = Object.keys(keywords).find((name) => keywords[name] === constUri);
    if (constName !== undefined) {
      const name = keywordNode.children[0].value;
      file.message(`'${name}' has only one value, so it can be '${constName}' instead`, { ancestors: [keywordNode] });
    }
  }
});

export default singleValueEnum;
