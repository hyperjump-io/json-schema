import { lintRule } from "../lint-rule.js";
import { findKeyword, visitKeywords } from "../utilities.js";

/**
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 */

const contains = {
  name: "contains",
  uris: ["https://json-schema.org/keyword/contains", "https://json-schema.org/keyword/draft-2019-09/contains"]
};
const contentMediaType = { name: "contentMediaType", uris: ["https://json-schema.org/keyword/contentMediaType"] };
const ifKeyword = { name: "if", uris: ["https://json-schema.org/keyword/if"] };

/**
 * Keywords that do nothing without a sibling, by URI, and that sibling. A
 * sibling can have more than one URI, because it can be different in
 * different dialects.
 */
const siblings = {
  "https://json-schema.org/keyword/contentSchema": contentMediaType,
  "https://json-schema.org/keyword/else": ifKeyword,
  "https://json-schema.org/keyword/maxContains": contains,
  "https://json-schema.org/keyword/minContains": contains,
  "https://json-schema.org/keyword/then": ifKeyword
};

const additionalItemsUri = "https://json-schema.org/keyword/draft-2019-09/additionalItems";
const itemsUri = "https://json-schema.org/keyword/draft-2019-09/items";

/** @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void> */
const missingSibling = lintRule({ origin: "json-schema-lint:missing-sibling", url: "https://hyperjump.io/json-schema/linting/rules/missing-sibling/" }, (tree, file) => {
  for (const [keywordUri, { name, uris }] of Object.entries(siblings)) {
    visitKeywords(tree, keywordUri, (keywordNode, schemaNode) => {
      if (uris.every((uri) => findKeyword(schemaNode, uri) === undefined)) {
        file.message(`'${keywordNode.children[0].value}' has no effect without '${name}'`, { ancestors: [keywordNode] });
      }
    });
  }

  // `additionalItems` needs `items` to be an array of schemas
  visitKeywords(tree, additionalItemsUri, (keywordNode, schemaNode) => {
    const name = keywordNode.children[0].value;
    const itemsNode = findKeyword(schemaNode, itemsUri);
    if (itemsNode === undefined) {
      file.message(`'${name}' has no effect without 'items'`, { ancestors: [keywordNode] });
    } else if (isSchemaValue(itemsNode.children[1])) {
      const itemsName = itemsNode.children[0].value;
      file.message(`'${name}' has no effect when '${itemsName}' is a schema, not an array of schemas`, { ancestors: [keywordNode] });
    }
  });
});

export default missingSibling;

/**
 * Whether `items` is one schema: an object or a boolean, or a `$ref` that
 * replaces the whole object, which isn't JSON
 *
 * @type (node: { type: string; jsonType?: string }) => boolean
 */
const isSchemaValue = (node) => node.jsonType === "object" || node.jsonType === "boolean" || node.type === "jref-reference";
