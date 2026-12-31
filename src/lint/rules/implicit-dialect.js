import { isReferenceSchema } from "../../schema/schema-nodes.js";
import { lintRule } from "../lint-rule.js";
import { canonicalDialectUri, findKeyword } from "../utilities.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 */

const schemaUri = "https://json-schema.org/keyword/schema";

/** @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void> */
const implicitDialect = lintRule({ origin: "json-schema-lint:implicit-dialect", url: "https://hyperjump.io/json-schema/linting/rules/implicit-dialect/" }, (tree, file) => {
  const schemaNode = /** @type JsonSchemaNode | undefined */ (tree.children[0]);
  // Without a dialect, the resolver reports it
  if (tree.dialectUri === undefined || schemaNode === undefined) {
    return;
  }

  // In draft-04 through draft-07, everything next to `$ref` is ignored. The
  // resolver uses a `$schema` there, but another implementation might not.
  if (isReferenceSchema(schemaNode)) {
    const dialectNode = schemaNode.children[0].children.find((property) => property.children[0].value === "$schema");
    if (dialectNode !== undefined) {
      file.message("'$schema' might be ignored, because it's next to '$ref'", { ancestors: [dialectNode] });
      return;
    }
  } else if (schemaNode.jsonType !== "object" || findKeyword(schemaNode, schemaUri)) {
    // A boolean schema can't have `$schema`
    return;
  }

  const dialectUri = canonicalDialectUri(tree.dialectUri) ?? tree.dialectUri;
  file.message(`The schema doesn't have '$schema', so it's '${dialectUri}' only because of how it was loaded`, { ancestors: [schemaNode] });
});

export default implicitDialect;
