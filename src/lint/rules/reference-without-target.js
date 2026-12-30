import { visit } from "unist-util-visit";
import { relativeFileUrl } from "@hyperjump/browser";
import { isReferenceSchema } from "../../schema/schema-nodes.js";
import { documentForLint } from "../document.js";
import { resourceOf } from "../dynamic-scope.js";
import { lintRule } from "../lint-rule.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaReferenceNode } from "../../schema/schema-ast.d.ts"
 * @import { FindSchemaResult } from "../find-schema.d.ts"
 */

/** @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void> */
const referenceWithoutTarget = lintRule({ origin: "json-schema-lint:reference-without-target", url: "https://hyperjump.io/json-schema/linting/rules/reference-without-target/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    // The schema wasn't resolved, so there's nothing to find references in
    return;
  }

  // The schemas that are a `$ref` with everything next to it ignored
  /** @type Set<string> */
  const replaced = new Set();
  visit(tree, "jref-reference", (node) => {
    if (isReferenceSchema(node)) {
      replaced.add(node.location);
    }
  });

  visit(tree, "jref-reference", (node) => {
    // What a reference that isn't to a schema finds is its format's to say
    if (node.toSchema === false) {
      return;
    }

    const result = /** @type FindSchemaResult */ (document.found.get(node.href));
    if (result.status === "missing" || result.status === "not-a-schema") {
      file.message(`The reference doesn't find a schema, because ${reasonFor(tree, /** @type JsonSchemaReferenceNode */ (node), result, replaced)}`, { ancestors: [node] });
    }
  });
});

export default referenceWithoutTarget;

/**
 * Why a reference doesn't find a schema, from the code of the error and the
 * location it's about. The error's own message is for developers.
 *
 * @type (tree: JsonSchemaDocumentNode, node: JsonSchemaReferenceNode, result: FindSchemaResult & { reason: Error }, replaced: ReadonlySet<string>) => string
 */
const reasonFor = (tree, node, result, replaced) => {
  // A document with schemas in it, like an OpenAPI document, isn't one itself
  const isDocument = resourceOf(node.location) === tree.uri && tree.children[0]?.type === "json";

  /** @type (uri: string) => string */
  const placeOf = (uri) => {
    const resource = resourceOf(uri);
    const fragment = uri.slice(resource.length);
    const isRoot = fragment === "" || fragment === "#";
    if (resource !== resourceOf(node.location)) {
      return `'${relativeFileUrl(isRoot ? resource : uri)}'`;
    }
    return isRoot ? `this ${isDocument ? "document" : "schema"}` : `'${fragment}'`;
  };

  if (result.status === "not-a-schema") {
    return `${placeOf(node.href)} isn't a schema`;
  }

  const { cause, url } = /** @type {{ cause: { code: string, anchor?: string }, url: string }} */ (/** @type unknown */ (result.reason));
  if (cause.code === "ERR_ANCHOR_NOT_FOUND") {
    return `there's no '${cause.anchor}' anchor in ${placeOf(resourceOf(node.href))}`;
  } else if (!cause.code.startsWith("ERR_POINTER_")) {
    return `'${relativeFileUrl(resourceOf(node.href))}' doesn't exist`;
  }

  // The location is where what's missing would be
  const end = url.lastIndexOf("/");
  const name = decodeURIComponent(url.slice(end + 1))
    .replaceAll("~1", "/")
    .replaceAll("~0", "~");
  const parent = url.slice(0, end);
  if (replaced.has(parent) || replaced.has(`${parent}#`)) {
    return `everything next to the '$ref' in ${placeOf(parent)} is ignored`;
  } else if (cause.code === "ERR_POINTER_NOT_INDEXABLE") {
    return `nothing inside ${placeOf(parent)} can be found`;
  } else if (cause.code === "ERR_POINTER_DUPLICATE_PROPERTY") {
    return `there's more than one '${name}' in ${placeOf(parent)}`;
  }
  return `there's no '${name}' in ${placeOf(parent)}`;
};
