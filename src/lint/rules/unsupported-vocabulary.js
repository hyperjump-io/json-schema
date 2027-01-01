import { hasDialect } from "../../session.js";
import { lintRule } from "../lint-rule.js";

/**
 * @import { Parent } from "unist"
 * @import { JsonNode } from "@hyperjump/browser"
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode } from "../../schema/schema-ast.d.ts"
 */

const vocabularyUri = "https://json-schema.org/keyword/vocabulary";

/**
 * The dialect a meta-schema defines has the required vocabularies that
 * aren't supported. Only the document's root defines one. A dialect that's
 * in the config isn't built from its meta-schema, so it can be used whatever
 * its `$vocabulary` says.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const unsupportedVocabulary = lintRule({ origin: "json-schema-lint:unsupported-vocabulary", url: "https://hyperjump.io/json-schema/linting/rules/unsupported-vocabulary/" }, (tree, file) => {
  const unsupported = tree.definedDialect?.unsupportedVocabularies;
  const session = file.data.jsonSchemaSession;
  if (unsupported === undefined || session === undefined || hasDialect(session, tree.uri)) {
    return;
  }

  const root = /** @type Parent */ (tree.children[0]);
  const keywordNodes = /** @type JsonSchemaKeywordNode[] */ (root.children);
  const keywordNode = keywordNodes.find((keywordNode) => keywordNode.keywordUri === vocabularyUri);
  const vocabulariesNode = /** @type JsonNode | undefined */ (keywordNode?.children[1]);
  if (vocabulariesNode?.jsonType !== "object") {
    return;
  }

  for (const property of vocabulariesNode.children) {
    const name = property.children[0].value;
    if (unsupported.includes(name)) {
      file.message(`The dialect can't be used, because the '${name}' vocabulary isn't supported`, { ancestors: [property] });
    }
  }
});

export default unsupportedVocabulary;
