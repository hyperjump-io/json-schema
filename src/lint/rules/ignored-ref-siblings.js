import { visit } from "unist-util-visit";
import { lintRule } from "../lint-rule.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaReferenceNode } from "../../schema/schema-ast.d.ts"
 */

/**
 * `$schema` decides the dialect, which is what makes `$ref` replace the
 * schema, so it isn't ignored. A comment never has an effect, so it isn't a
 * surprise that it's ignored.
 */
const notReported = new Set(["$ref", "$schema", "$comment"]);

/**
 * `definitions` is ignored too, so nothing finds its schemas, even a `$ref`
 * next to it. Tools generate one like that, so it says how to fix it.
 */
const definitions = "definitions";

/** @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void> */
const ignoredRefSiblings = lintRule({ origin: "json-schema-lint:ignored-ref-siblings", url: "https://hyperjump.io/json-schema/linting/rules/ignored-ref-siblings/" }, (tree, file) => {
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
      const name = property.children[0].value;
      if (name === definitions) {
        file.message(`'${name}' is ignored, because '$ref' replaces the schema it's in, so its schemas can't be found. Wrap the '$ref' in an 'allOf'.`, { place: property.position });
      } else if (!notReported.has(name)) {
        file.message(`'${name}' is ignored, because '$ref' replaces the schema it's in`, { place: property.position });
      }
    }
  });
});

export default ignoredRefSiblings;
