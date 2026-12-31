import { documentForLint } from "../document.js";
import { lintRule } from "../lint-rule.js";

/**
 * @import { Node, Parent } from "unist"
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 */

const schemaUri = "https://json-schema.org/keyword/schema";
const recursiveAnchorUri = "https://json-schema.org/keyword/draft-2019-09/recursiveAnchor";

/**
 * 2019-09 allows `$schema` at an embedded resource's root, but says a
 * document's resources should have the same dialect. Draft-04–07 don't
 * allow it there at all, which is `misplaced-dialect`'s, and 2020-12 allows
 * any dialect. The dialect a resource is in is its root's, and the one
 * around it is the closest schema's.
 *
 * A dialect is 2019-09, or a custom dialect based on it, if it has
 * `$recursiveAnchor`, which only 2019-09 has. It's in the vocabulary that
 * has `$id`, so without it, there are no embedded resources.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const embeddedDialectChange = lintRule({ origin: "json-schema-lint:embedded-dialect-change", url: "https://hyperjump.io/json-schema/linting/rules/embedded-dialect-change/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  /** @type (dialectUri: string) => boolean */
  const isDraft201909 = (dialectUri) => {
    const keywords = document.dialects.get(dialectUri)?.keywords;
    return keywords !== undefined && Object.values(keywords).includes(recursiveAnchorUri);
  };

  /** @type (node: Node, dialectUri: string | undefined) => void */
  const walk = (node, dialectUri) => {
    const schemaNode = /** @type JsonSchemaNode */ (/** @type unknown */ (node));
    if (schemaNode.type === "json-schema" && schemaNode.jsonType === "object" && dialectUri !== undefined && schemaNode.dialectUri !== dialectUri && isDraft201909(dialectUri)) {
      const keywordNodes = /** @type JsonSchemaKeywordNode[] */ (schemaNode.children);
      const dialectNode = keywordNodes.find((keywordNode) => keywordNode.keywordUri === schemaUri);
      if (dialectNode !== undefined) {
        file.message("'$schema' changes the dialect inside a 2019-09 schema, which other implementations might not support", { ancestors: [dialectNode] });
      }
    }

    const childDialectUri = schemaNode.type === "json-schema" ? schemaNode.dialectUri : dialectUri;
    for (const child of /** @type Parent */ (node).children ?? []) {
      walk(child, childDialectUri);
    }
  };

  walk(tree, undefined);
});

export default embeddedDialectChange;
