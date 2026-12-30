import { visit } from "unist-util-visit";
import unknownKeyword, { keywordDefinitionUri } from "../../keywords/unknown.js";
import { documentForLint } from "../document.js";
import { lintRule } from "../lint-rule.js";
import { didYouMean } from "../../schema/closest-keyword.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode } from "../../schema/schema-ast.d.ts"
 * @import { UnknownKeywordOptions } from "./unknown-keyword.d.ts"
 */

/**
 * A property of a schema is an unknown keyword if it isn't in the schema's
 * dialect (`https://json-schema.org/keyword/unknown#name`). Names that start
 * with `x-` are reserved for schema authors in every dialect, so they're
 * never misspelled keywords.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, UnknownKeywordOptions | void>
 */
const unknownKeywordRule = lintRule({ origin: "json-schema-lint:unknown-keyword", url: "https://hyperjump.io/json-schema/linting/rules/unknown-keyword/" }, async (tree, file, options) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }
  const ignore = new Set(options?.ignore ?? []);

  /** @type [JsonSchemaKeywordNode, string][] */
  const found = [];
  visit(tree, "json-schema", (schemaNode) => {
    // A draft-04–07 reference's properties aren't keywords
    if (schemaNode.type !== "json-schema" || schemaNode.jsonType !== "object") {
      return;
    }

    for (const keywordNode of /** @type JsonSchemaKeywordNode[] */ (schemaNode.children)) {
      const name = keywordNode.children[0].value;
      if (keywordDefinitionUri(keywordNode.keywordUri) === unknownKeyword.uri && name !== "$comment" && !name.startsWith("x-") && !ignore.has(name)) {
        found.push([keywordNode, schemaNode.dialectUri]);
      }
    }
  });

  for (const [keywordNode, dialectUri] of found) {
    // A dialect that can't be found was reported when the schema was
    // resolved
    const dialect = document.dialects.get(dialectUri);
    // The resolver reports unknown keywords where they aren't allowed
    if (dialect === undefined || dialect.unknownKeywords === "error") {
      continue;
    }

    const name = keywordNode.children[0].value;
    file.message(`'${name}' isn't a keyword in this dialect${didYouMean(name, dialect)}`, { ancestors: [keywordNode] });
  }
});

export default unknownKeywordRule;
