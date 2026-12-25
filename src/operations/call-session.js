import { Hyperjump } from "@hyperjump/browser";
import { toId } from "../identifiers.js";
import { SchemaRegistry } from "../registry/schema-registry.js";
import { assertOnlyValue } from "../registry/registry-lookup.js";

/**
 * @import { JsonSchemaConfig } from "../json-schema.d.ts"
 * @import { SessionOptions } from "../session.d.ts"
 * @import { DocumentSource } from "./document-source.d.ts"
 */

// What every operation runs in. It isn't part of the API.

/**
 * A session for one call, and the URI of its schema. It sees the config's
 * registry and the call's as one registry, and the call's `allowRetrieval`
 * and `defaultDialects` replace the config's. A schema given as a value is
 * added to the session's registry, in the call's `dialectUri` if it has no
 * `$schema`, found by a new `urn:uuid:` URI, which identifies it if it
 * doesn't have an `$id`, before the session is made, so the session's
 * registry never changes.
 *
 * @type (config: JsonSchemaConfig, schema: DocumentSource<unknown>, options?: SessionOptions) => { session: Hyperjump<JsonSchemaConfig>; uri: string }
 * @throws TypeError if the schema is JSON text instead of a URI
 * @throws Error if a schema given as a value has an `$id` another schema in
 *   the registry has, even if they're identical
 */
export const callSession = (config, schema, options = {}) => {
  if (typeof schema === "string") {
    if (jsonObjectText.test(schema)) {
      throw new TypeError("Expected a URI or a value, but got JSON text. Pass the value from 'JSON.parse' instead, or add a schema to a 'SchemaRegistry' as text and pass its URI.");
    }
    return { session: sessionFor(config, registryFor(config, options), options), uri: schema };
  }

  const uri = toId(`urn:uuid:${crypto.randomUUID()}`);
  const registry = (registryFor(config, options) ?? new SchemaRegistry()).with(/** @type any */ (schema), { retrievalUri: uri, dialectUri: options.dialectUri });
  assertOnlyValue(config, registry, uri);
  return { session: sessionFor(config, registry, options), uri };
};

/**
 * The start of a JSON object, even one with a syntax error. A URI can't have
 * a `{` or a `"`. A `{` alone isn't enough, because a file can be named
 * `{id}.json`, and other JSON, like `true`, can be a relative URI.
 */
const jsonObjectText = /^\s*\{\s*(?:"|\}?\s*$)/;

/**
 * A session for one call, without a document of its own, like `lint`'s
 * when the document is an instance, which isn't a schema to add to the
 * registry
 *
 * @type (config: JsonSchemaConfig, options?: SessionOptions) => Hyperjump<JsonSchemaConfig>
 */
export const plainSession = (config, options = {}) => sessionFor(config, registryFor(config, options), options);

/** @type (config: JsonSchemaConfig, options: SessionOptions) => JsonSchemaConfig["registry"] */
const registryFor = (config, options) => {
  if (options.registry === undefined) {
    return config.registry;
  }
  return config.registry === undefined ? options.registry : config.registry.concat(options.registry);
};

/** @type (config: JsonSchemaConfig, registry: JsonSchemaConfig["registry"], options: SessionOptions) => Hyperjump<JsonSchemaConfig> */
const sessionFor = (config, registry, options) => {
  /** @type JsonSchemaConfig */
  const sessionConfig = { ...config, registry };
  if (options.allowRetrieval !== undefined) {
    sessionConfig.allowRetrieval = options.allowRetrieval;
  }
  if (options.defaultDialects !== undefined) {
    Object.assign(sessionConfig, { defaultDialects: options.defaultDialects });
  }
  return new Hyperjump(sessionConfig);
};
