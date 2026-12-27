import { jsonValue, relativeFileUrl } from "@hyperjump/browser";
import { visit } from "unist-util-visit";
import { getFragment, getScheme, isIri, isIriReference, normalizeIri, resolveIri, toAbsoluteIri, toRelativeIri } from "@hyperjump/uri";
import { resolveId } from "../identifiers.js";
import { browse, getDialect } from "../session.js";
import { isSchemaDocument } from "../schema/schema-nodes.js";
import { differentResources, sameResource } from "../schema/same-resource.js";
import { loadAhead } from "../load-ahead.js";

/**
 * @import { Json, JsonErrorNode } from "@hyperjump/browser"
 * @import { Dialect } from "../dialect.d.ts"
 * @import { BundleOptions } from "../operations/bundle.d.ts"
 * @import { JsonSchemaDocumentNode, JsonSchemaNode, JsonSchemaReferenceNode } from "../schema/schema-ast.d.ts"
 * @import { AbsoluteIri, NormalizedIri } from "@hyperjump/uri"
 * @import { Id } from "../identifiers.js"
 * @import { Hyperjump, ReferenceTarget, Target } from "@hyperjump/browser"
 * @import { JsonSchemaConfig } from "../json-schema.d.ts"
 */

const definitionsUri = "https://json-schema.org/keyword/definitions";
const idUri = "https://json-schema.org/keyword/id";
const legacyIdUri = "https://json-schema.org/keyword/draft-07/id";
const notUri = "https://json-schema.org/keyword/not";

/**
 * The dialects that only allow `$schema` at the document's root. 2019-09
 * allows it at an embedded resource's root, and says resources in a
 * document should have the same dialect, which `embedded-dialect-change`
 * reports. 2020-12 and later allow any dialect there.
 */
const rootOnlyDialects = new Set([
  "http://json-schema.org/draft-04/schema",
  "http://json-schema.org/draft-06/schema",
  "http://json-schema.org/draft-07/schema"
]);

/**
 * See `bundle` in `src/operations/bundle.d.ts`. Everything that's retrieved
 * is retrieved first: the main document, the documents it references, and
 * their dialects. The bundle is made from them without retrieving anything.
 *
 * `generatedUri` is a URI that's only how the call found its schema, like
 * the `urn:uuid:` URI of a schema given as a value. A main schema that's
 * identified by it isn't in the bundle.
 *
 * @type (session: Hyperjump<JsonSchemaConfig>, uri: string, options?: BundleOptions, generatedUri?: string) => Promise<Json>
 */
export const bundle = async (session, uri, options = {}, generatedUri) => {
  // Relative URIs are resolved the way `browse` resolves them
  const contextUrl = /** @type AbsoluteIri | undefined */ (session.contextUrl);
  const externalSchemas = new Set(options.externalSchemas?.map((uri) => resolveId(uri, contextUrl)));

  const mainTarget = await schemaTarget(session, resolveId(uri, contextUrl));
  const main = mainTarget.document;
  const documents = await referencedDocuments(session, mainTarget, externalSchemas);

  /** @type Map<string, Dialect> */
  const dialects = new Map();
  for (const document of [main, ...documents]) {
    const dialectUri = document.dialectUri;
    if (dialectUri !== undefined && !dialects.has(dialectUri)) {
      dialects.set(dialectUri, await getDialect(session, dialectUri));
    }
  }

  return bundleDocuments(main, documents, dialects, options, main.uri === generatedUri);
};

/**
 * A bundle of the main document and the documents it references, with each
 * document's dialect
 *
 * @type (main: JsonSchemaDocumentNode, documents: JsonSchemaDocumentNode[], dialects: Map<string, Dialect>, options: BundleOptions, generated: boolean) => Json
 */
const bundleDocuments = (main, documents, dialects, options, generated) => {
  const { alwaysIncludeDialect = false, definitionNamingStrategy = "uri" } = options;
  const identifier = identifierFor(main, documents, options.id, generated);
  /** @type (document: JsonSchemaDocumentNode) => Dialect */
  const dialectOf = (document) => /** @type Dialect */ (dialects.get(/** @type string */ (document.dialectUri)));

  const mainRoot = /** @type JsonSchemaNode */ (main.children[0]);
  if (mainRoot.type === "jref-reference") {
    if (documents.length > 0) {
      throw Error(`Schemas can't be embedded in '${relativeFileUrl(main.uri)}', because its root is a '$ref' that replaces the whole object, so it can't have an identifier, and an implementation might ignore definitions next to it`);
    }

    // Nothing else in it means anything, so it isn't given a dialect or an
    // identifier
    return jsonValue(mainRoot);
  } else if (mainRoot.jsonType === "boolean") {
    // A boolean schema has no references
    return mainRoot.value;
  }

  assertDistinct([main, ...documents], identifier);

  const mainDialect = dialectOf(main);
  const bundled = identify(/** @type Record<string, Json> */ (jsonValue(mainRoot)), mainDialect, identifier(main.uri), "always");
  if (documents.length === 0) {
    return bundled;
  }

  const definitionsName = keywordName(mainDialect, definitionsUri);
  if (definitionsName === undefined) {
    throw Error(`Schemas can't be embedded in '${relativeFileUrl(main.uri)}', because its dialect, '${mainDialect.uri}', doesn't have definitions`);
  }

  const existing = /** @type Record<string, Json> | undefined */ (bundled[definitionsName]);

  // In these, an embedded schema can't say its dialect. Another
  // implementation would read one in another dialect as the main schema's.
  const rootOnlyDialect = rootOnlyDialects.has(mainDialect.uri);

  /** @type Record<string, Json> */
  const definitions = { ...existing };
  for (const document of documents) {
    const id = /** @type string */ (identifier(document.uri));
    // A document whose root is a `$ref` has no dialect, and can't be embedded
    // for that reason
    const isOtherDialect = document.dialectUri !== undefined && document.dialectUri !== main.dialectUri;
    if (rootOnlyDialect && isOtherDialect) {
      throw Error(`'${relativeFileUrl(document.uri)}' can't be embedded in '${relativeFileUrl(main.uri)}', because it's in the '${document.dialectUri}' dialect, and '${mainDialect.uri}' only allows '$schema' at the document's root, so it couldn't say its dialect`);
    }

    /** @type DialectInclusion */
    const inclusion = rootOnlyDialect ? "never" : (alwaysIncludeDialect || isOtherDialect ? "always" : "kept");
    const embedded = embeddable(document, dialectOf(document), id, inclusion);

    const name = definitionNamingStrategy === "uuid" ? crypto.randomUUID() : id;
    if (Object.hasOwn(definitions, name)) {
      throw Error(`'${relativeFileUrl(document.uri)}' can't be embedded in '${relativeFileUrl(main.uri)}', because its definitions already have '${name}'`);
    }
    definitions[name] = embedded;
  }
  bundled[definitionsName] = definitions;

  return bundled;
};

/**
 * What each document in a bundle is identified as. A schema can't be
 * identified by a `file:` URI, so a file without an identifier of its own
 * is identified by where it is relative to the main schema, which
 * references between them find it by. The main schema is identified by the
 * `id` option, and the other files' identifiers are resolved against it.
 * Without `id`, the main schema has no identifier and theirs are relative,
 * so they're resolved against wherever the bundle is. A main schema whose
 * URI was generated is identified by the `id` option too, or isn't
 * identified. Anything else keeps its URI, so an `id` that's different from
 * the main schema's is an error.
 *
 * @type (main: JsonSchemaDocumentNode, documents: JsonSchemaDocumentNode[], id: string | undefined, generated: boolean) => (uri: Id) => string | undefined
 */
const identifierFor = (main, documents, id, generated) => {
  const isFile = (/** @type Id */ uri) => getScheme(uri) === "file";
  if (generated) {
    const base = id === undefined ? undefined : bundleId(id);
    return (uri) => uri === main.uri ? base : uri;
  } else if (!isFile(main.uri)) {
    if (id !== undefined && bundleId(id) !== main.uri) {
      throw Error(`The schema is already identified as '${main.uri}', so the bundle can't be given the 'id' '${id}'`);
    }
    return (uri) => uri;
  }

  if (id === undefined) {
    assertNotReferencedByPath(main, documents);
    return (uri) => {
      if (!isFile(uri)) {
        return uri;
      } else if (uri === main.uri) {
        return undefined;
      }

      const relative = toRelativeIri(uri, main.uri);
      if (isIri(relative)) {
        // It's on another host, like a network share, so it's still absolute
        throw Error(`'${relativeFileUrl(uri)}' can't be embedded in '${relativeFileUrl(main.uri)}', because it has no path relative to it`);
      }
      return relative;
    };
  }

  const base = bundleId(id);
  return (uri) => isFile(uri) ? resolveIri(toRelativeIri(uri, main.uri) || base, base) : uri;
};

/**
 * A main schema without an identifier is only found by where the bundle is,
 * which isn't the path its file had. A reference to that path wouldn't find
 * it, but a fragment-only one in the main schema does.
 *
 * @type (main: JsonSchemaDocumentNode, documents: JsonSchemaDocumentNode[]) => void
 */
const assertNotReferencedByPath = (main, documents) => {
  for (const document of [main, ...documents]) {
    for (const reference of referencesIn(document)) {
      if (reference.toSchema === false || toAbsoluteIri(reference.href) !== main.uri) {
        continue;
      }

      const json = jsonValue(/** @type JsonSchemaReferenceNode */ (reference));
      const written = typeof json === "string" ? json : /** @type {{ $ref?: Json }} */ (json).$ref;
      if (written !== "" && !(typeof written === "string" && written.startsWith("#"))) {
        throw Error(`'${relativeFileUrl(document.uri)}' references '${relativeFileUrl(main.uri)}' by its path, which wouldn't find it in the bundle. Give the bundle an identifier with the 'id' option.`);
      }
    }
  }
};

/**
 * Two resources can't have the same identifier in the bundle. The `id`
 * option can give them the same one: `./x` and `../x` are the same URI when
 * `id` has no directory to go up from, and `id` can be the URI of another
 * schema.
 *
 * @type (documents: JsonSchemaDocumentNode[], identifier: (uri: Id) => string | undefined) => void
 */
const assertDistinct = (documents, identifier) => {
  /** @type Map<string, string> */
  const identified = new Map();
  for (const document of documents) {
    for (const uri of /** @type Id[] */ (Object.keys(document.embedded))) {
      const id = identifier(uri);
      if (id === undefined) {
        continue;
      }
      const other = identified.get(id);
      if (other !== undefined && other !== uri) {
        throw Error(`'${relativeFileUrl(other)}' and '${relativeFileUrl(uri)}' would both be identified as '${id}' in the bundle. Use an 'id' that isn't another schema's URI and has at least as many directories in its path as the references go up.`);
      }
      identified.set(id, uri);
    }
  }
};

/**
 * The `id` option, checked
 *
 * @type (id: string) => AbsoluteIri & NormalizedIri
 * @throws Error if it isn't an absolute URI that isn't a file, without a fragment
 */
const bundleId = (id) => {
  if (!isIri(id)) {
    throw Error(`The bundle's 'id' has to be an absolute URI: '${id}'`);
  }
  const base = normalizeIri(toAbsoluteIri(id));
  if (getScheme(base) === "file" || getFragment(id) !== undefined) {
    throw Error(`The bundle's 'id' has to be an absolute URI that isn't a file, without a fragment: '${id}'`);
  }
  return base;
};

/**
 * A schema document
 *
 * @typedef {Target<JsonSchemaDocumentNode, JsonSchemaNode>} DocumentTarget
 */

/**
 * The root of the document at a URI, as it's written, as a target. With
 * `referencedFrom`, the reference that led to it, the document it's in is
 * what caused it to be retrieved.
 *
 * @type (session: Hyperjump<JsonSchemaConfig>, uri: Id, referencedFrom?: Target) => Promise<DocumentTarget>
 */
const schemaTarget = async (session, uri, referencedFrom) => {
  const target = /** @type Target */ (await browse(session, uri, { referencedFrom, reference: "manual" }));
  if (!isSchemaDocument(target.document)) {
    throw Error(`'${relativeFileUrl(uri)}' isn't a schema`, { cause: { code: "ERR_NOT_A_SCHEMA" } });
  }

  return /** @type DocumentTarget */ (target);
};

/**
 * Every document the main document references, and the ones they
 * reference. A reference to a resource that's already in the bundle,
 * embedded or not, finds it there, so it isn't followed. That's looked
 * for in every document that's been gathered, not only the one the
 * reference is in, because a bundle is one document.
 *
 * A document's references are found by browsing it as it's written, which
 * gives each one as a target. v1's `$dynamicRef` is a name, so it never
 * references another document.
 *
 * @type (session: Hyperjump<JsonSchemaConfig>, main: DocumentTarget, externalSchemas: Set<Id>) => Promise<JsonSchemaDocumentNode[]>
 */
const referencedDocuments = async (session, main, externalSchemas) => {
  // What each document's references find is loaded ahead, so they're
  // retrieved at the same time. External schemas aren't retrieved.
  const ahead = loadAhead(session, (href) => !externalSchemas.has(/** @type Id */ (toAbsoluteIri(/** @type NormalizedIri */ (href)))));
  try {
    return await referencedDocumentsLoadingAhead(session, main, externalSchemas, ahead);
  } finally {
    await ahead.settled();
  }
};

/** @type (session: Hyperjump<JsonSchemaConfig>, main: DocumentTarget, externalSchemas: Set<Id>, ahead: ReturnType<typeof loadAhead>) => Promise<JsonSchemaDocumentNode[]> */
const referencedDocumentsLoadingAhead = async (session, main, externalSchemas, ahead) => {
  /** @type Map<string, [resource: JsonSchemaDocumentNode, document: JsonSchemaDocumentNode]> */
  const resources = new Map();
  addResources(resources, main.document);
  const documents = [main];
  for (let index = 0; index < documents.length; index++) {
    const { document } = documents[index];
    ahead.from(document);
    for (const reference of referencesIn(document)) {
      const uri = toAbsoluteIri(reference.href);
      // What a reference that isn't to a schema finds isn't part of a schema
      if (reference.toSchema === false || resources.has(uri) || externalSchemas.has(uri)) {
        continue;
      }

      const found = await schemaTarget(session, uri, { document, node: reference });
      if (found.document.uri !== uri) {
        // Embedded, it's only found by its identifier
        throw Error(`'${relativeFileUrl(uri)}' is identified as '${found.document.uri}', so a reference to '${relativeFileUrl(uri)}' wouldn't find it in the bundle`);
      }

      addResources(resources, found.document);
      documents.push(found);
    }
  }

  return documents.slice(1).map(({ document }) => document);
};

/**
 * The references in a document as it's written, in document order. They're
 * found with unist's `visit`, which goes through what a reference is written
 * as, so it finds what's in a `definitions` next to a draft-04 `$ref`.
 *
 * @type (document: JsonSchemaDocumentNode) => JsonSchemaReferenceNode<JsonErrorNode>[]
 */
const referencesIn = (document) => {
  /** @type JsonSchemaReferenceNode<JsonErrorNode>[] */
  const references = [];
  visit(document, "jref-reference", (node) => {
    references.push(/** @type JsonSchemaReferenceNode<JsonErrorNode> */ (/** @type unknown */ (node)));
  });
  return references;
};

/**
 * Add a document's resources to the bundle's. A bundle is one document, so
 * it can only have one resource for a URI. A resource another document has
 * too has to be identical.
 *
 * @type (resources: Map<string, [resource: JsonSchemaDocumentNode, document: JsonSchemaDocumentNode]>, document: JsonSchemaDocumentNode) => void
 * @throws SchemaError if a document already in the bundle has a different
 * resource with the same URI.
 */
const addResources = (resources, document) => {
  for (const uri in document.embedded) {
    const resource = document.embedded[uri];
    const bundled = resources.get(uri);
    if (bundled === undefined) {
      resources.set(uri, [resource, document]);
    } else if (!sameResource(bundled[0], resource)) {
      throw differentResources(resource, document, bundled[1]);
    }
  }
};

/**
 * A referenced document as a schema that can be embedded. A meta-schema
 * that defines a dialect can't be, because only a document's root defines
 * one, so it wouldn't work as one in the bundle.
 *
 * @type (document: JsonSchemaDocumentNode, dialect: Dialect, id: string, inclusion: DialectInclusion) => Record<string, Json>
 */
const embeddable = (document, dialect, id, inclusion) => {
  if (document.definedDialect !== undefined) {
    throw Error(`'${relativeFileUrl(document.uri)}' can't be embedded, because it's a meta-schema that defines a dialect, and only a document's root can`);
  }

  const root = /** @type JsonSchemaNode */ (document.children[0]);
  if (root.type === "jref-reference") {
    throw Error(`'${relativeFileUrl(document.uri)}' can't be embedded, because its root is a '$ref' that replaces the whole object, so an identifier would be ignored`);
  }

  /** @type Record<string, Json> */
  let schema;
  if (root.jsonType === "boolean") {
    // Only an object can have an identifier
    const notName = keywordName(dialect, notUri);
    if (!root.value && notName === undefined) {
      throw Error(`'${relativeFileUrl(document.uri)}' can't be embedded, because it's 'false' and its dialect, '${dialect.uri}', doesn't have 'not'`);
    }
    schema = root.value ? {} : { [/** @type string */ (notName)]: {} };
  } else {
    schema = /** @type Record<string, Json> */ (jsonValue(root));
  }

  return identify(schema, dialect, id, inclusion);
};

/**
 * Whether a schema gets `$schema`: `always`, `kept` only if it has one
 * already, or `never`, even if it has one
 *
 * @typedef {"always" | "kept" | "never"} DialectInclusion
 */

/**
 * Add `$schema` and an identifier to the root of a schema, first, the way
 * they're usually written. An identifier that's already there is replaced,
 * because a relative one would be resolved against the bundle instead of
 * where the schema came from. A plain-name fragment in it (draft-04 through
 * draft-07) is kept, because it's an anchor.
 *
 * @type (schema: Record<string, Json>, dialect: Dialect, id: string | undefined, inclusion: DialectInclusion) => Record<string, Json>
 */
const identify = (schema, dialect, id, inclusion) => {
  const { $schema, ...keywords } = schema;

  /** @type Record<string, Json> */
  const identified = {};
  if (inclusion === "never") {
    // It's the main schema's dialect, so leaving it out changes nothing
  } else if (typeof $schema === "string") {
    identified.$schema = $schema;
  } else if (inclusion === "always") {
    // draft-04 through draft-07 meta-schemas are conventionally written with
    // an empty fragment
    identified.$schema = keywordName(dialect, legacyIdUri) === undefined ? dialect.uri : `${dialect.uri}#`;
  }

  if (id !== undefined) {
    const idName = keywordName(dialect, idUri) ?? keywordName(dialect, legacyIdUri);
    if (idName === undefined) {
      throw Error(`A schema in the '${dialect.uri}' dialect can't be identified, because the dialect doesn't have '$id'`);
    }

    const previous = keywords[idName];
    delete keywords[idName];
    const fragment = typeof previous === "string" && isIriReference(previous) ? getFragment(previous) : undefined;
    identified[idName] = fragment ? `${id}#${fragment}` : id;
  }

  return { ...identified, ...keywords };
};

/** @type (dialect: Dialect, keywordUri: string) => string | undefined */
const keywordName = (dialect, keywordUri) => {
  for (const name in dialect.keywords) {
    if (dialect.keywords[name] === keywordUri) {
      return name;
    }
  }
};
