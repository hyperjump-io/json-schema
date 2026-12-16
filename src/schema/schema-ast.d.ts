import type { Data } from "unist";
import type { JsonWarning } from "@hyperjump/browser";
import type {
  JrefReferenceNode,
  JsonCommentNode,
  JsonErrorNode,
  JsonNode,
  JsonParseStatus,
  JsonPropertyNode,
  JsonStatusChildren
} from "@hyperjump/browser";
import type { AbsoluteIri, Iri, NormalizedIri } from "@hyperjump/uri";
import type { DialectDefinition } from "../dialect.d.ts";

/**
 * A node in a schema document. A schema AST is a JSON AST with some nodes
 * annotated, and each reference wrapped in a {@link JsonSchemaReferenceNode}
 * whose one child is the JSON it's written as. Nothing else is moved, added,
 * or removed, so it stringifies back to the original document and every
 * node keeps its position.
 *
 * - `json`: A value that isn't a schema, such as the value of `const`, an
 *   item in `required`, or the object that holds the subschemas of
 *   `properties`.
 * - `json-schema`: An object or boolean schema. Each property of an object
 *   schema is a {@link JsonSchemaKeywordNode}. A value where a keyword's
 *   shape expects a schema is a schema even if it isn't an object or boolean.
 *   It's invalid, and the resolver reports it.
 * - `jref-reference`: A reference ({@link JsonSchemaReferenceNode}).
 *
 * A node's `location` is relative to the schema resource that contains it.
 * Nodes in an embedded resource use that resource's URI, not the URI of the
 * document it's embedded in. That makes `location` the node's canonical URI.
 *
 * `X` works the same way as it does for `JsonNode`.
 */
export type JsonSchemaNode<X = never> = JsonNode<JsonSchemaAnnotations, JsonSchemaReferenceNode<X> | X, JsonSchemaPropertyAnnotations> | JsonSchemaReferenceNode<X>;

/**
 * A reference, which `@hyperjump/browser` follows to the URI it resolves to,
 * its `href`. Its one child is the JSON it's written as. It's to a schema,
 * unless it says it isn't (`toSchema`). One to a schema is one of two
 * things. A string is a value where a keyword's shape expects a reference,
 * like `$ref` since 2019-09. An object is a `$ref` in a dialect where `$ref`
 * replaces the whole object, such as draft-04 through draft-07. It works
 * like a JRef reference, and the object's other properties are ignored, so
 * they're plain JSON and not keywords, except `definitions`, which is a
 * keyword that still holds schemas.
 *
 * It's an interface, which a type can refer to itself through, but it's a
 * `JrefReferenceNode`. `X` works the same way as it does for `JsonNode`.
 */
export interface JsonSchemaReferenceNode<X = never> extends JrefReferenceNode<JsonSchemaReferenceAnnotations, JsonSchemaNode<X>> {}

/** The annotations of a {@link JsonSchemaReferenceNode} */
export type JsonSchemaReferenceAnnotations = {
  /** The resolved URI of the reference, normalized like a `json` node's */
  href: NormalizedIri;
  location: NormalizedIri;
  /**
   * `false` on a reference that isn't to a schema, in a format with
   * references of its own, like an OpenAPI Reference Object where a
   * Parameter Object is expected. The resolver never makes one. Whatever
   * it finds is followed like any reference, but it isn't part of a
   * schema: lint's rules about references leave it to the format's, and
   * compiling and bundling don't retrieve what it refers to.
   */
  toSchema?: false;
};

/**
 * The annotations of value nodes. See {@link JsonSchemaNode}. Every node's
 * `location` is an IRI, its resource's URI and a fragment, and it's
 * normalized like the resource's URI.
 */
export type JsonSchemaAnnotations = { location: NormalizedIri } & ({
  type: "json";
} | {
  type: "json-schema";
  /** The dialect of the schema resource this schema belongs to */
  dialectUri: string;
});

/**
 * The annotations of property nodes. Only the properties of an object schema
 * have a `keywordUri`. See {@link JsonSchemaKeywordNode}.
 */
export type JsonSchemaPropertyAnnotations = {
  keywordUri?: undefined;
} | {
  keywordUri: string;
};

/**
 * A schema node from a parse whose status is `failure`.
 */
export type JsonSchemaTolerantNode = JsonSchemaNode<JsonErrorNode>;

/**
 * A property of an object schema.
 */
export type JsonSchemaKeywordNode<X = never> = JsonPropertyNode<JsonSchemaAnnotations, JsonSchemaReferenceNode<X> | X, JsonSchemaPropertyAnnotations> & {
  /**
   * The URI of the keyword in the schema's dialect. A property that isn't a
   * keyword in the dialect gets `https://json-schema.org/keyword/unknown#`
   * followed by the property name. The dialect, usually through its
   * meta-schema, decides whether unknown keywords are allowed.
   */
  keywordUri: string;
};

/**
 * A schema resource. The root of a schema document is a schema resource, and
 * so is every subschema with an identifier (`$id`, or `id` in draft-04).
 *
 * Every resource in a document shares the same `embedded` object and has an
 * entry in it, so any resource in the document can find any other.
 * An embedded resource's root is the same node that appears at that location
 * in the tree of the document that contains it. It isn't copied or removed.
 *
 * `S` works the same way as it does for `JsonDocumentNode`.
 */
export type JsonSchemaDocumentNode<S extends JsonParseStatus = JsonParseStatus> = {
  type: "json-schema-document";
  status: S;
  children: JsonStatusChildren<S, JsonSchemaNode, JsonSchemaTolerantNode>;

  /** See `JsonDocumentNode` */
  comments: JsonCommentNode[];

  /**
   * What the JSON parser warned about, like a property name an object has
   * more than once. They don't keep the schema from being used, so `lint`
   * reports them as warnings. Only on a document parsed from text.
   */
  warnings?: JsonWarning[];

  /**
   * The resource's base URI, absolute and without a fragment. It's
   * normalized, because it's how the resource is found.
   */
  uri: AbsoluteIri & NormalizedIri;

  /**
   * The resource's URI as a URL, which is what `@hyperjump/browser` calls a
   * document's identifier
   */
  url: string;

  /**
   * The dialect of the resource. It's undefined if no dialect could be
   * determined, in which case nothing in the resource is a schema.
   */
  dialectUri?: string;

  /**
   * The dialect the document defines as a meta-schema, from a resolve hook
   * such as `$vocabulary`'s. It's identified by any URI the document is
   * found by. Only a document's root defines one, so an embedded resource
   * never has it.
   */
  definedDialect?: DialectDefinition;

  /** Plain-name fragments (`$anchor`) mapped to JSON Pointers */
  anchors: Record<string, string>;

  /**
   * Dynamic anchors (`$dynamicAnchor`) mapped to JSON Pointers. 2019-09's
   * `$recursiveAnchor: true` is a dynamic anchor named `""`.
   */
  dynamicAnchors: Record<string, string>;

  /** Every resource in the document by URI, shared by all of them */
  embedded: Record<string, JsonSchemaDocumentNode<S>>;

  /**
   * Where a document from a registry came from, from its entry's `origin`,
   * like the path of the file it was read from. Only the document's root
   * has it. It isn't an identifier.
   */
  origin?: string;

  data?: Data;
};
