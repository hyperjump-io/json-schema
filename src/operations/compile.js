import { hasScheme, isIriReference } from "@hyperjump/uri";
import { lower } from "../kernel/lower.js";
import { Validator } from "../kernel/validator.js";
import { withResolvedUris } from "../kernel/kernel-uris.js";
import { schemaReads } from "../kernel/kernel.js";
import { kernelDefinitions } from "../kernel/definitions.js";
import { callSession, plainSession } from "./call-session.js";
import { resolveId } from "../identifiers.js";
import { definitionsOf } from "../definition-of.js";

/**
 * @import { AbsoluteIri } from "@hyperjump/uri"
 * @import { Id } from "../identifiers.js"
 * @import { JsonSchemaConfig } from "../json-schema.d.ts"
 * @import { Kernel } from "../kernel/kernel.d.ts"
 * @import * as API from "./compile.d.ts"
 */

/** @type typeof API.compile */
export const compile = async (config, schema, options) => {
  const { session, uri } = callSession(config, schema, options);
  const kernel = await lower(session, uri);
  return /** @type any */ (new Validator(kernelDefinitions(definitionsOf(config), kernel), kernel));
};

/** @type typeof API.serialize */
export const serialize = (compiled) => /** @type Validator */ (/** @type unknown */ (compiled)).serialize();

/** @type (value: unknown) => boolean */
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * `restore`'s `uri`, resolved the way a schema's URI is. Only a relative one
 * needs a session, which knows what to resolve it against.
 *
 * @type (config: JsonSchemaConfig, uri: string) => Id
 */
const whereItIs = (config, uri) => {
  const contextUrl = isIriReference(uri) && !hasScheme(uri) ? plainSession(config).contextUrl : undefined;
  return resolveId(uri, /** @type AbsoluteIri | undefined */ (contextUrl));
};

/** @type typeof API.restore */
export const restore = (config, serialized, options = {}) => {
  /** @type Kernel */
  let kernel;
  try {
    kernel = JSON.parse(serialized);
  } catch (error) {
    throw Error("Can't restore it, because it isn't JSON text from 'serialize'.", { cause: error });
  }

  const version = isObject(kernel) ? kernel.kernel : undefined;
  if (version !== 1) {
    throw Error(`Can't restore a compiled schema in kernel version ${JSON.stringify(version)}. This version of the library only supports version 1.`);
  }

  // JSON that isn't from `serialize` says so, rather than failing somewhere
  // in an evaluator. Expressions aren't checked.
  if (typeof kernel.uri !== "string" || !isObject(kernel.schemas) || !isObject(kernel.resources) || !Object.hasOwn(kernel.schemas, kernel.uri)) {
    throw Error("Can't restore it, because it isn't a compiled schema from 'serialize'. It needs a 'uri' that's one of its 'schemas', and 'resources'.");
  }

  // What's read is worked out again rather than trusted, because an
  // evaluator that doesn't track what an expression reads fails
  /** @type Kernel["reads"] */
  const reads = { evaluated: [], dynamicScope: [] };
  for (const handle in kernel.schemas) {
    const schema = kernel.schemas[handle];
    for (const state of schemaReads(schema)) {
      reads[state].push(handle);
    }
  }

  // Plugins see each keyword's definition, asserting formats are
  // validated with theirs, and escape hatches by their keyword's `evaluate`
  const uri = options.uri === undefined ? undefined : whereItIs(config, options.uri);
  const restored = withResolvedUris({ ...kernel, reads }, uri);
  return /** @type any */ (new Validator(kernelDefinitions(definitionsOf(config), restored), restored));
};
