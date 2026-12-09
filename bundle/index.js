import { v4 as uuid } from "uuid";
import { jrefTypeOf } from "@hyperjump/browser/jref";
import * as JsonPointer from "@hyperjump/json-pointer";
import { resolveIri, toAbsoluteIri } from "@hyperjump/uri";
import { hasSchema } from "../lib/index.js";
import { getSchema, toSchema, getKeywordName } from "../lib/experimental.js";
import { getLegacyRootRefDocument } from "../lib/schema.js";
import { BundleError } from "./bundle-error.js";


export { BundleError };
export const URI = "uri", UUID = "uuid";

const defaultOptions = {
  alwaysIncludeDialect: false,
  definitionNamingStrategy: URI,
  externalSchemas: []
};

// `bundle()` does not rewrite the schema it was given. A legacy root `$ref`
// ignores every keyword beside it, so the referenced schemas cannot be
// embedded and still match the input. The caller can wrap the `$ref` in
// `allOf` and bundle that schema.
const legacyRootRefError = (document, cause) => new BundleError(
  `Cannot bundle '${document.baseUri}'. Its root is a $ref ('${document.root.href}'). '${document.dialectId}' ignores keywords beside $ref, so referenced schemas cannot be embedded without rewriting the schema. bundle() does not rewrite schemas. Wrap the $ref in allOf before bundling.`,
  cause === undefined ? undefined : { cause }
);

const throwIfLegacyRootRef = (uri, browser, cause) => {
  const document = getLegacyRootRefDocument(uri, browser);
  if (document !== undefined) {
    throw legacyRootRefError(document, cause);
  }
};

export const bundle = async (url, options = {}) => {
  const fullOptions = { ...defaultOptions, ...options };
  // Shared with getSchema so a document retrieved while resolving `url` can be
  // inspected after references are followed.
  const browser = { _cache: {} };

  throwIfLegacyRootRef(url, browser);

  let mainSchema;
  try {
    mainSchema = await getSchema(url, browser);
  } catch (error) {
    throwIfLegacyRootRef(url, browser, error);
    throw error;
  }

  throwIfLegacyRootRef(url, browser);

  fullOptions.contextUri = mainSchema.document.baseUri;
  fullOptions.contextDialectId = mainSchema.document.dialectId;

  const bundled = toSchema(mainSchema);
  fullOptions.bundlingLocation = "/" + getKeywordName(fullOptions.contextDialectId, "https://json-schema.org/keyword/definitions");
  if (JsonPointer.get(fullOptions.bundlingLocation, bundled) === undefined) {
    JsonPointer.assign(fullOptions.bundlingLocation, bundled, {});
  }

  await doBundling(mainSchema.uri, bundled, fullOptions);

  if (Object.keys(JsonPointer.get(fullOptions.bundlingLocation, bundled)).length === 0) {
    JsonPointer.remove(fullOptions.bundlingLocation, bundled);
  }

  return bundled;
};

const doBundling = async (schemaUri, bundled, fullOptions, contextSchema, visited = new Set()) => {
  visited.add(schemaUri);

  const schema = await getSchema(schemaUri, contextSchema);
  for (const reference of allReferences(schema.document.root)) {
    const uri = toAbsoluteIri(resolveIri(reference.href, schema.document.baseUri));
    if (visited.has(uri) || fullOptions.externalSchemas.includes(uri)) {
      continue;
    }

    if (uri in schema.document.embedded && !(uri in schema._cache) && !hasSchema(uri)) {
      // Already in the bundle, but it can reference external schemas relative to its own $id
      await doBundling(uri, bundled, fullOptions, schema, visited);
      continue;
    }

    const externalSchema = await getSchema(uri, contextSchema);
    const embeddedSchema = toSchema(externalSchema, {
      contextUri: externalSchema.document.baseUri.startsWith("file:") ? fullOptions.contextUri : undefined,
      includeDialect: fullOptions.alwaysIncludeDialect ? "always" : "auto",
      contextDialectId: fullOptions.contextDialectId
    });
    let id;
    if (fullOptions.definitionNamingStrategy === URI) {
      const idToken = getKeywordName(externalSchema.document.dialectId, "https://json-schema.org/keyword/id")
        || getKeywordName(externalSchema.document.dialectId, "https://json-schema.org/keyword/draft-04/id");
      id = embeddedSchema[idToken];
    } else if (fullOptions.definitionNamingStrategy === UUID) {
      id = uuid();
    } else {
      throw Error(`Unknown definition naming strategy: ${fullOptions.definitionNamingStrategy}`);
    }
    const pointer = JsonPointer.append(id, fullOptions.bundlingLocation);
    JsonPointer.assign(pointer, bundled, embeddedSchema);

    await doBundling(uri, bundled, fullOptions, schema, visited);
  }
};

const allReferences = function* (node) {
  switch (jrefTypeOf(node)) {
    case "object":
      for (const property in node) {
        yield* allReferences(node[property]);
      }
      break;
    case "array":
      for (const item of node) {
        yield* allReferences(item);
      }
      break;
    case "reference":
      yield node;
      break;
  }
};
