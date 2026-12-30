import { documentForLint } from "../document.js";
import { duplicateSchemas } from "../duplicate-schemas.js";
import { lintRule } from "../lint-rule.js";
import { redundantSchemas } from "../redundant-schemas.js";

/**
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 */

/**
 * The schemas are what `all`/`any` apply, compared by what they lower to
 * (`redundantSchemas`), so no keyword is named. A copy (`duplicateSchemas`)
 * is found even if it annotates or what it allows can't be compared, and
 * says that it's a copy.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const redundantSchema = lintRule({ origin: "json-schema-lint:redundant-schema", url: "https://hyperjump.io/json-schema/linting/rules/redundant-schema/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  const copies = duplicateSchemas(document).filter(({ op }) => op !== "one");
  for (const { keywordNode, node } of copies) {
    file.message(`This schema is already in '${keywordNode.children[0].value}', so it has no effect`, { ancestors: [node] });
  }

  const copyNodes = new Set(copies.map(({ node }) => node));
  for (const { op, keywordNode, node, other } of redundantSchemas(document)) {
    if (copyNodes.has(node)) {
      continue;
    }

    const name = keywordNode.children[0].value;
    const otherSchema = other === undefined ? `another schema in '${name}'` : `'${name}/${other}'`;
    const reason = op === "all" ? `it allows everything ${otherSchema} allows` : `${otherSchema} allows everything it allows`;
    file.message(`This schema has no effect, because ${reason}`, { ancestors: [node] });
  }
});

export default redundantSchema;
