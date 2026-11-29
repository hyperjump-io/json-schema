import { keywordDefinitionUri } from "../../keywords/unknown.js";
import { operationsOf, propertyOperations } from "../analysis.js";
import { affectsAReader, effectOf } from "../effect.js";
import { documentForLint } from "../document.js";
import { emptyArrays } from "../empty-arrays.js";
import { lintRule } from "../lint-rule.js";
import { marksAreRead, schemaGroup } from "../schema-group.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 * @import { LintDocument } from "../document.d.ts"
 */

const unknownUri = "https://json-schema.org/keyword/unknown";

/**
 * What a keyword does is what it lowers to, and what the keywords that read
 * it lower to with it, so no keyword is named.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const keywordWithoutEffect = lintRule({ origin: "json-schema-lint:keyword-without-effect", url: "https://hyperjump.io/json-schema/linting/rules/keyword-without-effect/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  const lowered = document.schemas;
  for (const [schemaNode, keywords] of lowered) {
    /** @type ReturnType<typeof schemaGroup> | undefined */
    let group;
    /** @type boolean | undefined */
    let marksMightBeRead;
    /** @type string[] | undefined */
    let required;

    const keywordNodes = /** @type JsonSchemaKeywordNode[] */ (schemaNode.jsonType === "object" ? schemaNode.children : []);
    for (const keywordNode of keywordNodes) {
      // An unknown keyword is `unknown-keyword`'s, so its `ignore` option
      // works, and an empty array the specs don't allow is `empty-array`'s
      if (keywordDefinitionUri(keywordNode.keywordUri) === unknownUri || emptyArrays(keywordNode).length > 0 || affectsAReader(keywords, keywordNode)) {
        continue;
      }

      const keyword = keywords.find((keyword) => keyword.keywordNode === keywordNode);
      let withoutEffect;
      if (keyword === undefined) {
        // A sibling that every keyword that reads it lowers the same without
        withoutEffect = keywords.some(({ sourceNodes }) => sourceNodes.includes(keywordNode));
      } else {
        const effect = effectOf(document, keyword);
        const marks = effect === "marks" || effect === "marksAll";
        if (marks && marksMightBeRead === undefined) {
          group = schemaGroup(document, schemaNode);
          marksMightBeRead = group.open || marksAreRead(document, group);
        }
        withoutEffect = effect === "none" || (marks && !marksMightBeRead);

        // A keyword that only marks a property the group requires says
        // the property is meant to have any value, which is what
        // `required-property-not-defined` asks for
        if (withoutEffect && marks && group !== undefined) {
          required ??= requiredIn(document, group);
          withoutEffect = !required.some((name) => propertyOperations([keyword], name)?.length !== 0);
        }
      }

      if (withoutEffect) {
        file.message(`'${keywordNode.children[0].value}' has no effect`, { place: keywordNode.position });
      }
    }
  }
});

export default keywordWithoutEffect;

/**
 * The properties the schemas of a group require (`hasProperty`)
 *
 * @type (document: LintDocument, group: ReturnType<typeof schemaGroup>) => string[]
 */
const requiredIn = (document, group) => {
  return group.schemas.flatMap((member) => (document.reached.get(/** @type JsonSchemaNode */ (member)) ?? []).flatMap((keyword) => {
    return operationsOf(keyword.group.expression).flatMap((operation) => operation.op === "hasProperty" ? [operation.name] : []);
  }));
};
