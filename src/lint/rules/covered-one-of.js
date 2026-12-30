import { allowsNothing } from "../allows-nothing.js";
import { documentForLint } from "../document.js";
import { duplicateSchemas } from "../duplicate-schemas.js";
import { lintRule } from "../lint-rule.js";
import { coveredSchemas } from "../redundant-schemas.js";

/**
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 */

/**
 * The schemas are what `one` applies, compared by what they lower to
 * (`coveredSchemas`), so no keyword is named. A copy (`duplicateSchemas`) is
 * found even if what it allows can't be compared, and says that it's a copy.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const coveredOneOf = lintRule({ origin: "json-schema-lint:covered-one-of", url: "https://hyperjump.io/json-schema/linting/rules/covered-one-of/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  const copies = duplicateSchemas(document)
    .filter(({ op, expression }) => op === "one" && !allowsNothing(document, expression));
  for (const { keywordNode, node } of copies) {
    const name = keywordNode.children[0].value;
    file.message(`This schema is already in '${name}', so a value it matches always fails '${name}'`, { ancestors: [node] });
  }

  const copyNodes = new Set(copies.map(({ node }) => node));
  for (const { keywordNode, node, other } of coveredSchemas(document)) {
    if (copyNodes.has(node)) {
      continue;
    }

    const name = keywordNode.children[0].value;
    const otherSchema = other === undefined ? `another schema in '${name}'` : `'${name}/${other}'`;
    file.message(`A value this schema matches always fails '${name}', because ${otherSchema} matches it too`, { ancestors: [node] });
  }
});

export default coveredOneOf;
