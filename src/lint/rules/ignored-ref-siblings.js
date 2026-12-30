import { visit } from "unist-util-visit";
import { operationsOf } from "../analysis.js";
import { documentForLint, lowerSchemaForLint } from "../document.js";
import { resourceOf } from "../dynamic-scope.js";
import { lintRule } from "../lint-rule.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode, JsonSchemaReferenceNode } from "../../schema/schema-ast.d.ts"
 * @import { LintDocument } from "../document.d.ts"
 * @import { IgnoredRefSiblingsOptions } from "./ignored-ref-siblings.d.ts"
 */

/**
 * `$schema` decides the dialect, which is what makes `$ref` replace the
 * schema, so it isn't ignored. A comment never has an effect, so it isn't a
 * surprise that it's ignored.
 */
const notReported = new Set(["$ref", "$schema", "$comment"]);

/**
 * `definitions` is ignored too, so nothing finds its schemas, even a `$ref`
 * next to it. Tools generate one like that, so it says so.
 */
const definitions = "definitions";

/** @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, IgnoredRefSiblingsOptions | void> */
const ignoredRefSiblings = lintRule({ origin: "json-schema-lint:ignored-ref-siblings", url: "https://hyperjump.io/json-schema/linting/rules/ignored-ref-siblings/" }, async (tree, file, options) => {
  const document = options?.ignoreAnnotations ? await documentForLint(tree, file) : undefined;

  /** @type [JsonSchemaReferenceNode, JsonSchemaKeywordNode][] */
  const siblings = [];
  visit(tree, "jref-reference", (node) => {
    // Only a schema that's a reference (draft-04 through draft-07), which is
    // written as an object. A `$ref` keyword's value is a string, and what's
    // next to a reference that isn't to a schema is its format's to say.
    const reference = /** @type JsonSchemaReferenceNode */ (/** @type unknown */ (node));
    const objectNode = reference.children[0];
    if (objectNode.jsonType !== "object" || reference.toSchema === false) {
      return;
    }

    for (const property of /** @type JsonSchemaKeywordNode[] */ (objectNode.children)) {
      if (!notReported.has(property.children[0].value)) {
        siblings.push([reference, property]);
      }
    }
  });

  for (const [reference, property] of siblings) {
    if (document !== undefined && await onlyAnnotates(document, reference, property)) {
      continue;
    }

    const name = property.children[0].value;
    const consequence = name === definitions ? ", so its schemas can't be found" : "";
    file.message(`'${name}' is ignored, because '$ref' replaces the schema it's in${consequence}`, { ancestors: [property] });
  }
});

export default ignoredRefSiblings;

/**
 * Whether a property next to a reference would only annotate if the
 * reference didn't replace the schema: it's a keyword of the dialect that
 * lowers to nothing but annotations. It isn't a keyword where it is, so it's
 * lowered in a schema of its own. An unknown keyword has no effect in these
 * dialects, so it isn't one, and might be a misspelling.
 *
 * @type (document: LintDocument, reference: JsonSchemaReferenceNode, property: JsonSchemaKeywordNode) => Promise<boolean>
 */
const onlyAnnotates = async (document, reference, property) => {
  const dialectUri = document.tree.embedded[resourceOf(reference.location)]?.dialectUri;
  const keywords = (dialectUri === undefined ? undefined : document.dialects.get(dialectUri))?.keywords ?? {};
  const name = property.children[0].value;
  if (!Object.hasOwn(keywords, name)) {
    return false;
  }

  const schemaNode = /** @type JsonSchemaNode */ ({
    ...reference.children[0],
    type: "json-schema",
    dialectUri,
    children: [{ ...property, keywordUri: keywords[name] }]
  });
  const operations = (await lowerSchemaForLint(document, schemaNode) ?? []).flatMap(({ expression }) => operationsOf(expression));
  return operations.length > 0 && operations.every((operation) => {
    return operation.op === "annotate" || (operation.op === "format" && !operation.assert);
  });
};
