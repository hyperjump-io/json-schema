import { lower } from "../kernel/lower.js";
import { Validator } from "../kernel/validator.js";
import { withResolvedUris } from "../kernel/kernel-uris.js";
import { schemaReads } from "../kernel/kernel.js";
import { kernelDefinitions } from "../kernel/definitions.js";
import { callSession } from "./call-session.js";
import { definitionsOf } from "../definition-of.js";

/**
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
 * Copy the serialized kernel's JSON data so restored validators
 * don't share mutable state with the caller.
 *
 * @type (value: unknown) => unknown
 */
const copyJson = (value) => {
  if (value === null || typeof value !== "object") {
    return value;
  } else if (Array.isArray(value)) {
    return value.map(copyJson);
  }

  const copy = /** @type Record<string, unknown> */ ({ ...value });
  for (const key of Object.keys(copy)) {
    copy[key] = copyJson(copy[key]);
  }
  return copy;
};

/** @type typeof API.restore */
export const restore = (config, serialized, options = {}) => {
  const kernel = /** @type Kernel */ (serialized);
  const version = isObject(serialized) ? kernel.kernel : undefined;
  if (version !== 1) {
    throw Error(`Can't restore a compiled schema in kernel version ${JSON.stringify(version)}. This version of the library only supports version 1.`);
  }

  // A file that's truncated or isn't from `serialize` says so, rather than
  // failing somewhere in an evaluator. Expressions aren't checked.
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
  const restored = withResolvedUris(/** @type Kernel */ (copyJson({ ...kernel, reads })), options.uri);
  return /** @type any */ (new Validator(kernelDefinitions(definitionsOf(config), restored), restored));
};
