import { visit } from "unist-util-visit";
import { hasOp } from "../../kernel/kernel.js";
import { allowsNothing, schemaAllowsNothing } from "../allows-nothing.js";
import { documentForLint, schemaAt } from "../document.js";
import { effectOf } from "../effect.js";
import { emptyArrays } from "../empty-arrays.js";
import { lintRule } from "../lint-rule.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 * @import { LintDocument } from "../document.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
 */

const constUri = "https://json-schema.org/keyword/const";

/**
 * A keyword allows nothing if its group does (`allowsNothing`), so no
 * keyword is named. A schema that's a reference (draft-04 through draft-07)
 * has no keywords, so it's checked by what it refers to.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const keywordAllowsNothing = lintRule({ origin: "json-schema-lint:keyword-allows-nothing", url: "https://hyperjump.io/json-schema/linting/rules/keyword-allows-nothing/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  for (const [schemaNode, keywords] of document.schemas) {
    for (const keyword of keywords) {
      const { group, keywordNode } = keyword;
      if (rejectsEverything(document, keyword) && canBeFalse(document, schemaNode, keywords)) {
        file.message(`'${keywordNode.children[0].value}' allows nothing. Use 'false' as the schema instead.`, { ancestors: [keywordNode] });
        continue;
      }

      // An empty array the specs don't allow is `empty-array`'s
      if (emptyArrays(keywordNode).length > 0 || !allowsNothing(document, group.expression)) {
        continue;
      }

      const name = keywordNode.children[0].value;
      const valueNode = keywordNode.children[1];
      const reason = valueNode.jsonType === "array" && valueNode.children.length === 0 ? "is empty" : "allows nothing";
      file.message(`'${name}' ${reason}, so nothing is valid against it`, { ancestors: [keywordNode] });
    }
  }

  visit(tree, "jref-reference", (node) => {
    const [objectNode] = node.children;
    if (node.toSchema !== false && objectNode.jsonType === "object" && schemaAllowsNothing(document, schemaAt(document, node.href))) {
      const refNode = objectNode.children.find((property) => property.children[0].value === "$ref");
      file.message("'$ref' allows nothing, so nothing is valid against it", { ancestors: [refNode ?? node] });
    }
  });
});

export default keywordAllowsNothing;

/**
 * Whether a keyword is a `not` of a schema that allows everything
 *
 * @type (document: LintDocument, keyword: LoweredKeyword) => boolean
 */
const rejectsEverything = (document, keyword) => {
  const { expression } = keyword.group;
  return expression.op === "not" && expression.of.op === "apply" && effectOf(document, keyword, expression.of.schema) !== "some";
};

/**
 * Whether a schema that allows nothing could be `false` instead. Its dialect
 * has to have boolean schemas, which came in draft-06 with `const`, and the
 * schema can't say anything `false` can't, like a `description` or an `$id`.
 *
 * @type (document: LintDocument, schemaNode: JsonSchemaNode, keywords: LoweredKeyword[]) => boolean
 */
const canBeFalse = (document, schemaNode, keywords) => {
  if (schemaNode.type !== "json-schema" || schemaNode.jsonType !== "object") {
    return false;
  }

  const dialect = document.dialects.get(schemaNode.dialectUri);
  if (dialect === undefined || !Object.values(dialect.keywords).includes(constUri)) {
    return false;
  }

  const lowered = new Set(keywords.flatMap(({ keywordNode, sourceNodes }) => [keywordNode, ...sourceNodes]));
  return /** @type JsonSchemaKeywordNode[] */ (schemaNode.children).every((keywordNode) => lowered.has(keywordNode))
    && !keywords.some(({ group }) => hasOp(group.expression, "annotate"));
};
