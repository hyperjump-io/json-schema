import { documentForLint } from "../document.js";
import { lintRule } from "../lint-rule.js";

/**
 * @import { Node, Parent } from "unist"
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 */

const schemaUri = "https://json-schema.org/keyword/schema";
const legacyIdUri = "https://json-schema.org/keyword/draft-07/id";

/**
 * Where `$schema` is allowed depends on the dialect of the schema it's in,
 * not the one it names. The resolver ignores it where a schema resource
 * doesn't start, except next to a draft-04–07 `$ref`, where it decides what
 * `$ref` means. A schema resource's root has an empty fragment.
 *
 * Draft-04 through draft-07 only allow `$schema` at the document's root, and
 * 2019-09 and later allow it at the root of every schema resource. A dialect
 * is one of those drafts, or a custom dialect based on one, if it has their
 * `$id`, which later dialects don't.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const misplacedDialect = lintRule({ origin: "json-schema-lint:misplaced-dialect", url: "https://hyperjump.io/json-schema/linting/rules/misplaced-dialect/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  /** @type (dialectUri: string) => boolean */
  const isRootOnly = (dialectUri) => {
    const keywords = document.dialects.get(dialectUri)?.keywords;
    return keywords !== undefined && Object.values(keywords).includes(legacyIdUri);
  };

  /** @type (node: Node, dialectUri: string | undefined) => void */
  const walk = (node, dialectUri) => {
    const schemaNode = /** @type JsonSchemaNode */ (/** @type unknown */ (node));
    const isSchema = schemaNode.type === "json-schema" || (schemaNode.type === "jref-reference" && schemaNode.toSchema !== false);
    // A schema that no schema is around, like a Schema Object in an OpenAPI
    // document, is in the dialect it was read in, unless it starts a
    // resource, which OpenAPI allows `$schema` in
    const isResourceRoot = schemaNode.type === "json-schema" && schemaNode.location.endsWith("#");
    const enclosingDialectUri = dialectUri ?? (schemaNode.type === "json-schema" && !isResourceRoot ? schemaNode.dialectUri : undefined);
    // A reference's properties are in the object it's written as
    const objectNode = schemaNode.type === "jref-reference" ? schemaNode.children[0] : schemaNode;
    if (isSchema && objectNode.jsonType === "object" && enclosingDialectUri !== undefined && node !== tree.children[0]) {
      for (const property of /** @type JsonSchemaKeywordNode[] */ (objectNode.children)) {
        const isDialect = schemaNode.type === "jref-reference" ? property.children[0].value === "$schema" : property.keywordUri === schemaUri;
        if (!isDialect) {
          continue;
        }

        const isIgnored = schemaNode.type === "json-schema" && !isResourceRoot;
        if (isRootOnly(enclosingDialectUri)) {
          file.message(`'$schema' ${isIgnored ? "is" : "might be"} ignored, because it isn't at the root of the document`, { ancestors: [property] });
        } else if (isIgnored) {
          file.message("'$schema' is ignored, because the schema it's in doesn't have '$id'", { ancestors: [property] });
        }
      }
    }

    // A reference has no dialect, so one in the `definitions` next to a root
    // `$ref` isn't checked
    const childDialectUri = schemaNode.type === "json-schema" ? schemaNode.dialectUri : dialectUri;
    for (const child of /** @type Parent */ (node).children ?? []) {
      walk(child, childDialectUri);
    }
  };

  // The document's root is where `$schema` always belongs, so it's skipped
  walk(tree, undefined);
});

export default misplacedDialect;
