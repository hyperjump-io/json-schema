import { VFileMessage } from "vfile-message";
import { fromJs, fromJson, hasStatus, relativeFileUrl } from "@hyperjump/browser";
import { getScheme } from "@hyperjump/uri";
import { iriPlace, iriProblem, noUrl, resolveId, toId } from "../identifiers.js";
import { toVFileMessage } from "../output/validation-error.js";
import { SchemaError } from "../schema/schema-error.js";
import { toSchemaMessage } from "../schema/resolve-text.js";

/**
 * @import { JsonNode } from "@hyperjump/browser"
 * @import { JsonSchemaDefinitions } from "../json-schema.d.ts"
 * @import { SchemaRegistry } from "./schema-registry.d.ts"
 * @import { Dialect, DialectDefinition } from "../dialect.d.ts"
 * @import { ResolveContext } from "../keyword.d.ts"
 * @import { Id } from "../identifiers.js"
 * @import { Position } from "unist"
 * @import { SchemaMessage } from "../schema/schema-error.d.ts"
 */

/**
 * A schema as it was added, as JSON text. It never changes, so everything
 * derived from it can be cached. `stringified` says the text was made from a
 * value, which is resolved without positions, so its problems have none.
 * It isn't enumerable, so iterating a registry gives entries as they're
 * documented, and the modules that index a registry read entries by
 * iterating it.
 *
 * @typedef {{
 *   schema: string;
 *   stringified: boolean;
 *   retrievalUri?: Id;
 *   dialectUri?: Id;
 *   origin?: string;
 * }} RegistryEntry
 */

/**
 * An entry by a URI it's found by. One that can't be identified is found by
 * its retrieval URI, with the problem.
 *
 * @typedef {{
 *   entry: RegistryEntry;
 *   uri: Id;
 *   error?: Error;
 * }} IndexedEntry
 */

/**
 * `fromRegistry` is set if the entry was identified with a dialect another
 * entry in the same registry defines. An entry that's waiting for its
 * dialect, or can't be identified, has the URI it's probably identified by,
 * if its root has an `$id` or `id`, so a lookup that misses it can say why.
 *
 * @typedef {{
 *   uri: Id;
 *   definedDialect?: DialectDefinition;
 *   fromRegistry?: true;
 * } | {
 *   error: Error;
 *   fromRegistry?: true;
 *   probably?: Id;
 * } | {
 *   waitingFor: Id;
 *   probably?: Id;
 * }} Identification
 */

/**
 * Finds a dialect defined by an entry in the same registry
 *
 * @typedef {(dialectUri: Id) => DialectDefinition | undefined} RegistryDialects
 */

/**
 * Identifications that only depend on the definitions and the entry, which
 * every index of a registry with the entry can share. That's what keeps a
 * registry that's one edit away from another cheap to index.
 *
 * @type WeakMap<JsonSchemaDefinitions, WeakMap<RegistryEntry, Identification>>
 */
const identifications = new WeakMap();

/**
 * An index of a registry for some definitions: each entry by the URI it's
 * identified by with their dialects. A registry never changes, and neither
 * do the definitions, so neither does its index.
 */
export class RegistryIndex {
  /** @type JsonSchemaDefinitions */
  #definitions;

  /** @type Map<Id, IndexedEntry[]> */
  #byUri;

  /**
   * The dialects entries define, by each URI the entry is found by
   *
   * @type Map<Id, DialectDefinition>
   */
  #dialects;

  /**
   * Entries whose dialect isn't defined yet, with the dialect they're
   * waiting for and the URI they're probably identified by
   *
   * @type Map<RegistryEntry, { waitingFor: Id; probably?: Id }>
   */
  #waiting;

  /**
   * Entries that can't be identified and don't have a retrieval URI to be
   * found by, with their problem and the URI they're probably identified by
   *
   * @type Map<RegistryEntry, { error: Error; probably?: Id }>
   */
  #unidentified;

  /**
   * @param {JsonSchemaDefinitions} definitions
   * @param {SchemaRegistry} registry
   */
  constructor(definitions, registry) {
    this.#definitions = definitions;
    this.#byUri = new Map();
    this.#dialects = new Map();
    this.#waiting = new Map();
    this.#unidentified = new Map();

    for (const entry of /** @type Iterable<RegistryEntry> */ (registry)) {
      this.#identify(entry);
    }
    this.#identifyWaiting();
  }

  /**
   * Index an entry. One that's waiting for a dialect is only found by its
   * retrieval URI until it's identified. Resolving it can still retrieve its
   * dialect's meta-schema, which identifying it can't.
   *
   * @type (entry: RegistryEntry) => boolean
   */
  #identify(entry) {
    let cache = identifications.get(this.#definitions);
    if (!cache) {
      cache = new WeakMap();
      identifications.set(this.#definitions, cache);
    }

    let identification = cache.get(entry);
    if (!identification) {
      identification = identify(this.#definitions, entry, this.#registryDialect);
      if (!("waitingFor" in identification) && !identification.fromRegistry) {
        cache.set(entry, identification);
      }
    }

    const wasWaiting = this.#waiting.has(entry);
    if ("waitingFor" in identification) {
      if (!wasWaiting && entry.retrievalUri !== undefined) {
        this.#add(entry.retrievalUri, { entry, uri: entry.retrievalUri });
      }
      this.#waiting.set(entry, identification);
      return false;
    }

    if (wasWaiting) {
      this.#waiting.delete(entry);
      if (entry.retrievalUri !== undefined) {
        this.#remove(entry.retrievalUri, entry);
      }
    }

    if ("error" in identification) {
      if (entry.retrievalUri === undefined) {
        this.#unidentified.set(entry, identification);
      } else {
        this.#add(entry.retrievalUri, { entry, uri: entry.retrievalUri, error: identification.error });
      }
      return true;
    }

    const { uri, definedDialect } = identification;

    // An entry is found by the URI it's identified by and by its retrieval
    // URI, like a retrieved schema is found by the URI it was retrieved from
    const keys = entry.retrievalUri === undefined || entry.retrievalUri === uri ? [uri] : [uri, entry.retrievalUri];
    for (const key of keys) {
      this.#add(key, { entry, uri });
      if (definedDialect) {
        this.#dialects.set(key, definedDialect);
      }
    }
    return true;
  }

  /** @type (key: Id, indexed: IndexedEntry) => void */
  #add(key, indexed) {
    const entries = this.#byUri.get(key);
    if (entries) {
      entries.push(indexed);
    } else {
      this.#byUri.set(key, [indexed]);
    }
  }

  /** @type (key: Id, entry: RegistryEntry) => void */
  #remove(key, entry) {
    const entries = /** @type IndexedEntry[] */ (this.#byUri.get(key)).filter((indexed) => indexed.entry !== entry);
    if (entries.length === 0) {
      this.#byUri.delete(key);
    } else {
      this.#byUri.set(key, entries);
    }
  }

  /** @type RegistryDialects */
  #registryDialect = (dialectUri) => this.#dialects.get(dialectUri);

  /**
   * Identifying an entry can define a dialect another entry is waiting for,
   * so this goes until nothing changes.
   */
  #identifyWaiting() {
    let changed = true;
    while (changed) {
      changed = false;
      for (const entry of this.#waiting.keys()) {
        changed = this.#identify(entry) || changed;
      }
    }
  }

  /**
   * The entry found by a URI
   *
   * @type (uri: Id) => IndexedEntry | undefined
   * @throws SchemaError if more than one entry is found by the URI, with a
   *   `duplicate-id` problem in each of them
   */
  lookup(uri) {
    const found = this.#byUri.get(uri);
    if (!found) {
      return;
    } else if (found.length > 1) {
      throw new SchemaError(found.map((indexed) => duplicate(indexed, uri)));
    }

    return found[0];
  }

  /**
   * The entry that can't be identified, with its problem, that a URI a
   * lookup missed probably identifies: its root's `$id` or `id`, which is
   * what identifies it in most dialects, but which one only its dialect
   * says.
   *
   * @type (uri: Id) => IndexedEntry | undefined
   * @throws Error if the entry is waiting for its dialect
   *   (`ERR_DIALECT_NOT_DEFINED`)
   * @throws SchemaError if the problem is in its identifier
   */
  missed(uri) {
    for (const { waitingFor, probably } of this.#waiting.values()) {
      if (probably === uri) {
        throw Error(`'${uri}' is in the registry, but it can't be identified until the '${waitingFor}' dialect is defined`, { cause: { code: "ERR_DIALECT_NOT_DEFINED", dialect: waitingFor } });
      }
    }
    for (const [entry, { error, probably }] of this.#unidentified) {
      if (probably === uri) {
        // The registry's message can say more than resolving the entry would,
        // like that a schema in a registry can't be identified by a file
        if (error instanceof VFileMessage) {
          throw new SchemaError([toSchemaMessage(error, uri, "error", entry.origin)]);
        }
        return { entry, uri, error };
      }
    }
  }
}

/**
 * What identifying an entry needs from its root: whether it's an object, its
 * `$schema`, and its properties. A property's value is only made into a node
 * for a keyword whose resolve hook runs.
 *
 * @typedef {{
 *   isObject: boolean;
 *   $schema?: string;
 *   properties: [string, () => JsonNode][];
 * }} Root
 */

/**
 * Find the URI an entry is identified by. That depends on the dialect, so
 * only the root's resolve hooks (`$id`, `$vocabulary`) run. Nothing is
 * retrieved, so an entry whose dialect isn't in the definitions or defined
 * by another entry in the same registry has to wait for it.
 *
 * Every entry is identified when a registry is first used, so it's parsed
 * with `JSON.parse`, which is much faster than building a tree with
 * positions. Only a problem needs positions, so an entry added as text is
 * parsed again into a tree if there is one.
 *
 * @type (definitions: JsonSchemaDefinitions, entry: RegistryEntry, registryDialect: RegistryDialects) => Identification
 */
export const identify = (definitions, entry, registryDialect) => {
  const root = parsedRoot(entry);
  if (root) {
    const identification = identifyRoot(definitions, entry, registryDialect, root);
    // A value has no positions, so it isn't parsed again for them
    if (!("error" in identification) || entry.stringified) {
      return identification;
    }
  }

  const { retrievalUri } = entry;
  const { document, errors } = fromJson(entry.schema, noUrl);
  if (!hasStatus(document, "success")) {
    // The parser recovers what it can, which can include the identifier
    return {
      error: Error(`The schema${retrievalUri ? ` at '${retrievalUri}'` : ""} isn't valid JSON`, { cause: toVFileMessage(errors[0]) }),
      probably: probableId(nodeRoot(/** @type JsonNode */ (document.children[0])), retrievalUri)
    };
  }

  return identifyRoot(definitions, entry, registryDialect, nodeRoot(document.children[0]));
};

/**
 * The root of an entry from `JSON.parse`. Its nodes don't have positions.
 * It's undefined if the entry isn't valid JSON.
 *
 * @type (entry: RegistryEntry) => Root | undefined
 */
const parsedRoot = (entry) => {
  let value;
  try {
    value = JSON.parse(entry.schema);
  } catch {
    return;
  }

  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return { isObject: false, properties: [] };
  }

  return {
    isObject: true,
    $schema: typeof value.$schema === "string" ? value.$schema : undefined,
    properties: Object.entries(value).map(([name, propertyValue]) => [name, () => fromJs(propertyValue, noUrl)])
  };
};

/** @type (node: JsonNode) => Root */
const nodeRoot = (node) => {
  if (node.jsonType !== "object") {
    return { isObject: false, properties: [] };
  }

  const $schemaNode = propertyValue(node, "$schema");
  return {
    isObject: true,
    $schema: $schemaNode?.jsonType === "string" ? $schemaNode.value : undefined,
    properties: node.children.map((property) => [property.children[0].value, () => /** @type JsonNode */ (property.children[1])])
  };
};

/** @type (definitions: JsonSchemaDefinitions, entry: RegistryEntry, registryDialect: RegistryDialects, root: Root) => Identification */
const identifyRoot = (definitions, entry, registryDialect, root) => {
  const { retrievalUri } = entry;
  const dialectUri = root.$schema ?? entry.dialectUri;

  /** @type Dialect | undefined */
  let dialect;
  /** @type true | undefined */
  let fromRegistry;
  if (root.isObject && dialectUri !== undefined) {
    let absoluteDialectUri;
    try {
      absoluteDialectUri = toId(dialectUri);
    } catch (error) {
      return { error: /** @type Error */ (error), probably: probableId(root, retrievalUri) };
    }

    dialect = definitions.dialects[absoluteDialectUri];
    if (dialect === undefined) {
      const definition = registryDialect(absoluteDialectUri);
      if (definition === undefined) {
        return { waitingFor: absoluteDialectUri, probably: probableId(root, retrievalUri) };
      }
      dialect = { ...definition, uri: absoluteDialectUri };
      fromRegistry = true;
    }
  }

  try {
    let uri = retrievalUri;
    /** @type DialectDefinition | undefined */
    let definedDialect;
    /** @type JsonNode | undefined */
    let uriNode;
    /** @type string | undefined */
    let ignoredId;
    if (root.isObject && dialect !== undefined) {
      ({ uri, definedDialect, uriNode, ignoredId } = rootEffects(definitions, root, dialect, retrievalUri));
    }

    if (uri === undefined) {
      const ignored = ignoredId === undefined
        ? ""
        : `. Its '${ignoredId}' is ignored, because in draft-04 through draft-07, everything next to '$ref' is. Wrap the '$ref' in an 'allOf'.`;
      throw Error(`A schema in a registry needs an '$id' or a retrieval URI${ignored}`);
    }

    if (getScheme(uri) === "file") {
      const written = uriNode?.jsonType === "string" ? uriNode.value : relativeFileUrl(uri);
      throw new VFileMessage(`'${written}' identifies the schema by a 'file:' URI. A schema in a registry can't be identified by a file. Give it an absolute URI that isn't a file.`, { place: uriNode?.position, ruleId: "file-uri-not-allowed", source: "json-schema" });
    }

    return { uri, definedDialect, fromRegistry };
  } catch (error) {
    return { error: /** @type Error */ (error), fromRegistry, probably: probableId(root, retrievalUri) };
  }
};

/**
 * The base URI the root's identifier sets, if any, and the dialect it
 * defines. A root that's a reference (draft-04 through draft-07 `$ref`)
 * ignores both.
 *
 * `uriNode` is the value that set it. `ignoredId` is the name of an
 * identifier a reference ignores, for the error when there's no URI.
 *
 * @type (definitions: JsonSchemaDefinitions, root: Root, dialect: Dialect, retrievalUri: Id | undefined) => { uri?: Id; uriNode?: JsonNode; definedDialect?: DialectDefinition; ignoredId?: string }
 */
const rootEffects = (definitions, root, dialect, retrievalUri) => {
  /** @type Id | undefined */
  let uri;
  /** @type JsonNode | undefined */
  let uriNode;
  /** @type DialectDefinition | undefined */
  let definedDialect;
  let isReference = false;
  /** @type string | undefined */
  let idName;
  // A reference ignores an invalid identifier too, and it can come after it
  /** @type VFileMessage | undefined */
  let problem;

  for (const [name, valueNodeOf] of root.properties) {
    const keywordUri = Object.hasOwn(dialect.keywords, name) ? dialect.keywords[name] : undefined;
    const keyword = keywordUri === undefined ? undefined : definitions.keywords[keywordUri];
    if (!keyword?.resolve) {
      continue;
    }

    const valueNode = valueNodeOf();

    /** @type ResolveContext */
    const context = {
      vocabulary: (uri) => definitions.vocabularies[toId(uri)],
      dialectUri: dialect.uri,
      setBaseUri: (reference) => {
        idName = name;
        try {
          uri = resolveId(reference, retrievalUri);
          uriNode = valueNode;
        } catch (error) {
          problem ??= new VFileMessage(`'${reference}' isn't a valid URI reference: ${iriProblem(error)}`, { place: iriPlace(valueNode, error), ruleId: keyword.uri, source: "json-schema" });
        }
      },
      addAnchor: () => {},
      addDynamicAnchor: () => {},
      setReference: () => {
        isReference = true;
      },
      defineDialect: (definition) => {
        definedDialect = definition;
      },
      message: (reason) => {
        problem ??= new VFileMessage(reason, { place: valueNode.position, ruleId: keyword.uri, source: "json-schema" });
      }
    };
    keyword.resolve(/** @type any */ (valueNode), context);
  }

  if (isReference) {
    return { uri: retrievalUri, ignoredId: idName };
  }

  if (problem !== undefined) {
    throw problem;
  }

  return { uri: uri ?? retrievalUri, uriNode: uri === undefined ? undefined : uriNode, definedDialect };
};

/**
 * The schema was parsed without errors, so it has no error nodes
 *
 * @type (node: JsonNode & { jsonType: "object" }, name: string) => JsonNode | undefined
 */
const propertyValue = (node, name) => {
  return /** @type JsonNode | undefined */ (node.children.find((property) => property.children[0].value === name)?.children[1]);
};

/**
 * One of the entries a URI finds when it finds more than one, as a problem
 * in it. It's at the entry's `$id` or `id` if the URI is the one that
 * identifies it, and nowhere if it's the retrieval URI. An entry added as
 * text is parsed again for the position, which only a problem needs. One
 * added as a value has no positions.
 *
 * @type (indexed: IndexedEntry, uri: Id) => SchemaMessage
 */
const duplicate = ({ entry, uri: identifiedBy }, uri) => {
  /** @type SchemaMessage */
  const message = {
    source: "json-schema",
    ruleId: "duplicate-id",
    severity: "error",
    documentUri: identifiedBy,
    message: `More than one schema in the registry is found by '${relativeFileUrl(uri)}'`
  };
  const place = identifiedBy === uri && !entry.stringified ? idPosition(entry) : undefined;
  if (place !== undefined) {
    message.place = place;
  }
  if (entry.origin !== undefined) {
    message.origin = entry.origin;
  }
  return message;
};

/** @type (entry: RegistryEntry) => Position | undefined */
const idPosition = (entry) => {
  const { document } = fromJson(entry.schema, noUrl);
  if (!hasStatus(document, "success")) {
    return;
  }
  const node = /** @type JsonNode */ (document.children[0]);
  if (node.jsonType !== "object") {
    return;
  }
  return (propertyValue(node, "$id") ?? propertyValue(node, "id"))?.position;
};

/**
 * The URI an entry whose dialect isn't known is probably identified by: its
 * root's `$id`, or `id` (draft-04), resolved against its retrieval URI
 *
 * @type (root: Root, retrievalUri: Id | undefined) => Id | undefined
 */
const probableId = (root, retrievalUri) => {
  for (const [name, valueNodeOf] of root.properties) {
    if (name !== "$id" && name !== "id") {
      continue;
    }
    const node = valueNodeOf();
    if (node.jsonType === "string") {
      try {
        return resolveId(node.value, retrievalUri);
      } catch {
        return;
      }
    }
  }
};
