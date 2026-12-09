import { visit } from "unist-util-visit";

/**
 * @import { Node } from "unist"
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode, JsonSchemaTolerantNode } from "../schema/schema-ast.d.ts"
 */

/** Each official dialect's URI as its meta-schema identifies itself, by the URI without a fragment */
const canonicalDialectUris = new Map([
  "http://json-schema.org/draft-04/schema#",
  "http://json-schema.org/draft-06/schema#",
  "http://json-schema.org/draft-07/schema#",
  "https://json-schema.org/draft/2019-09/schema",
  "https://json-schema.org/draft/2020-12/schema",
  "https://json-schema.org/v1"
].map((uri) => [uri.replace(/#$/, ""), uri]));

/**
 * An official dialect's URI as its meta-schema identifies itself, like
 * draft-07's with an empty fragment, by its URI without a fragment. It's
 * undefined for any other dialect.
 *
 * @type (dialectUri: string) => string | undefined
 */
export const canonicalDialectUri = (dialectUri) => canonicalDialectUris.get(dialectUri);

const schemaUri = "https://json-schema.org/keyword/schema";

/**
 * Call `visitor` with the value of every `$schema` in the document that's a
 * string. In draft-04 through draft-07, a schema with `$ref` is a reference,
 * whose properties aren't keywords, but its `$schema` still decides its
 * dialect, so it's visited too.
 *
 * @type (tree: JsonSchemaDocumentNode, visitor: (valueNode: JsonSchemaNode & { jsonType: "string" }) => void) => void
 */
export const visitDialectUris = (tree, visitor) => {
  visit(tree, (node) => {
    const schemaNode = /** @type JsonSchemaNode */ (/** @type unknown */ (node));
    const isSchema = schemaNode.type === "json-schema" || (schemaNode.type === "jref-reference" && schemaNode.toSchema !== false);
    // A reference's properties are in the object it's written as
    const objectNode = schemaNode.type === "jref-reference" ? schemaNode.children[0] : schemaNode;
    if (!isSchema || objectNode.jsonType !== "object") {
      return;
    }

    for (const property of /** @type JsonSchemaKeywordNode[] */ (objectNode.children)) {
      const isDialect = schemaNode.type === "jref-reference" ? property.children[0].value === "$schema" : property.keywordUri === schemaUri;
      const valueNode = property.children[1];
      if (isDialect && valueNode.jsonType === "string") {
        visitor(valueNode);
      }
    }
  });
};

/**
 * Call `visitor` with every keyword in the document with the given keyword
 * URI and the schema it's in. Keywords are found by URI, never by name, so
 * this works in every dialect that has the keyword and finds nothing in one
 * that doesn't.
 *
 * @type (tree: JsonSchemaDocumentNode, keywordUri: string, visitor: (keywordNode: JsonSchemaKeywordNode, schemaNode: JsonSchemaNode) => void) => void
 */
export const visitKeywords = (tree, keywordUri, visitor) => {
  visit(tree, "json-schema", (node) => {
    const schemaNode = /** @type JsonSchemaNode */ (/** @type unknown */ (node));
    if (schemaNode.jsonType !== "object") {
      return;
    }

    for (const property of /** @type JsonSchemaKeywordNode[] */ (schemaNode.children)) {
      if (property.keywordUri === keywordUri) {
        visitor(property, schemaNode);
      }
    }
  });
};

/**
 * A keyword in a schema, by keyword URI. It's undefined if the schema
 * doesn't have the keyword or isn't an object. Use it instead of
 * `siblingKeyword` when you need the keyword's name or position, not just
 * its value.
 *
 * @type (schemaNode: JsonSchemaNode, keywordUri: string) => JsonSchemaKeywordNode | undefined
 */
export const findKeyword = (schemaNode, keywordUri) => {
  if (schemaNode.jsonType !== "object") {
    return;
  }

  for (const property of /** @type JsonSchemaKeywordNode[] */ (schemaNode.children)) {
    if (property.keywordUri === keywordUri) {
      return property;
    }
  }
};

/**
 * The value of a keyword in a schema, by keyword URI, such as `if` for
 * `then`. It's undefined if the schema doesn't have the keyword or isn't an
 * object.
 *
 * @type (schemaNode: JsonSchemaNode, keywordUri: string) => JsonSchemaNode | undefined
 */
export const siblingKeyword = (schemaNode, keywordUri) => findKeyword(schemaNode, keywordUri)?.children[1];

/**
 * Where a property name is in a keyword's value: its entry, if the value is
 * an object, or the item that's the name, if it's an array, like in
 * `required`. It's undefined if it isn't there.
 *
 * @type (keywordNode: JsonSchemaKeywordNode, name: string) => Node | undefined
 */
export const nodeFor = (keywordNode, name) => {
  const valueNode = /** @type JsonSchemaNode */ (keywordNode.children[1]);
  if (valueNode.jsonType === "object") {
    return valueNode.children.find((propertyNode) => propertyNode.children[0].value === name);
  } else if (valueNode.jsonType === "array") {
    return valueNode.children.find((itemNode) => itemNode.jsonType === "string" && itemNode.value === name);
  }
};
