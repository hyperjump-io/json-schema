import { duplicateItems } from "../../keywords/utilities.js";
import { lintRule } from "../lint-rule.js";
import { visitKeywords } from "../utilities.js";

/**
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 */

const enumUri = "https://json-schema.org/keyword/enum";

/** @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void> */
const duplicateEnumValues = lintRule({ origin: "json-schema-lint:duplicate-enum-values", url: "https://hyperjump.io/json-schema/linting/rules/duplicate-enum-values/" }, (tree, file) => {
  visitKeywords(tree, enumUri, (keywordNode) => {
    const valueNode = keywordNode.children[1];
    if (valueNode.jsonType !== "array") {
      return;
    }

    const name = keywordNode.children[0].value;
    for (const itemNode of duplicateItems(valueNode)) {
      const what = itemNode.jsonType === "string" ? `'${itemNode.value}'` : "This value";
      file.message(`${what} is already in '${name}'`, { ancestors: [itemNode] });
    }
  });
});

export default duplicateEnumValues;
