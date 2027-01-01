import { browse, relativeFileUrl } from "@hyperjump/browser";
import { toId } from "./identifiers.js";
import { definitionsOf } from "./definition-of.js";
import { isSchemaDocument } from "./schema/schema-nodes.js";
import { withValidateFormats } from "./dialects/extend-dialect.js";

/**
 * @import { Hyperjump } from "@hyperjump/browser"
 * @import { Dialect } from "./dialect.d.ts"
 * @import { JsonSchemaConfig } from "./json-schema.d.ts"
 * @import { JsonSchemaDocumentNode, JsonSchemaNode } from "./schema/schema-ast.d.ts"
 * @import { Id } from "./identifiers.js"
 * @import * as API from "./session.d.ts"
 */

/**
 * What a session keeps for schemas, in its state, made the first time it's
 * needed
 *
 * - `dialects` are the dialects built from meta-schemas in this session.
 * - `pendingDialects` are the dialects whose meta-schemas are being
 *   retrieved.
 * - `waiting` maps the documents that are waiting on a dialect to the
 *   dialects they're waiting on.
 *
 * @typedef {{
 *   dialects: Record<string, Dialect>,
 *   pendingDialects: Record<string, Promise<Dialect>>,
 *   waiting: Map<Id, Set<Id>>
 * }} Schemas
 */

/** The key of a session's schemas in its state */
const schemasKey = {};

/** @type (session: Hyperjump<JsonSchemaConfig>) => Schemas */
const schemasOf = (session) => session.state(schemasKey, () => ({
  dialects: {},
  pendingDialects: {},
  waiting: new Map()
}));

export { browse } from "@hyperjump/browser";

/** @type typeof API.hasDialect */
export const hasDialect = (session, uri) => dialectOf(session, toId(uri)) !== undefined;

/** @type (session: Hyperjump<JsonSchemaConfig>, uri: Id) => Dialect | undefined */
const dialectOf = (session, uri) => definitionsOf(session.config).dialects[uri] ?? schemasOf(session).dialects[uri];

/** @type typeof API.getDialect */
export const getDialect = async (session, dialectUri, options = {}) => {
  const uri = toId(dialectUri);

  const dialect = dialectOf(session, uri);
  if (dialect) {
    return dialect;
  }

  const { pendingDialects, waiting } = schemasOf(session);
  const referencedFrom = [options.referencedFrom ?? []].flat().map(toId);
  for (const from of referencedFrom) {
    if (from === uri) {
      throw Error(`The '${relativeFileUrl(uri)}' meta-schema describes itself, so its dialect has to be in the 'dialects' option of jsonSchemaConfig.`);
    }
    if (isWaitingOn(waiting, uri, from)) {
      throw Error(`The meta-schemas for the '${relativeFileUrl(from)}' and '${relativeFileUrl(uri)}' dialects depend on each other`);
    }
  }

  pendingDialects[uri] ??= loadDialect(session, uri).finally(() => {
    delete pendingDialects[uri];
  });

  // The documents that asked wait on the dialect until it's loaded
  const waits = referencedFrom.filter((from) => !waiting.get(from)?.has(uri));
  for (const from of waits) {
    waiting.set(from, (waiting.get(from) ?? new Set()).add(uri));
  }
  try {
    return await pendingDialects[uri];
  } finally {
    for (const from of waits) {
      const waitingOn = /** @type Set<Id> */ (waiting.get(from));
      waitingOn.delete(uri);
      if (waitingOn.size === 0) {
        waiting.delete(from);
      }
    }
  }
};

/**
 * Whether the document at `uri` is waiting on the `target` dialect, itself
 * or through the dialects it waits on. A dialect is loaded from the
 * document at its URI, so it waits on what that document waits on. If the
 * document that needs a dialect is one that dialect is waiting on, neither
 * would ever finish.
 *
 * @type (waiting: Map<Id, Set<Id>>, uri: Id, target: Id, visited?: Set<Id>) => boolean
 */
const isWaitingOn = (waiting, uri, target, visited = new Set()) => {
  if (uri === target) {
    return true;
  }

  visited.add(uri);
  for (const next of waiting.get(uri) ?? []) {
    if (!visited.has(next) && isWaitingOn(waiting, next, target, visited)) {
      return true;
    }
  }

  return false;
};

/** @type (session: Hyperjump<JsonSchemaConfig>, uri: Id) => Promise<Dialect> */
const loadDialect = async (session, uri) => {
  const { dialects } = schemasOf(session);
  let metaSchema;
  try {
    metaSchema = (await browse(session, uri, { reference: "manual" })).document;
  } catch (error) {
    throw Error(`Unable to retrieve the meta-schema for the '${relativeFileUrl(uri)}' dialect`, { cause: error });
  }

  if (!isSchemaDocument(metaSchema)) {
    throw Error(`The meta-schema for the '${relativeFileUrl(uri)}' dialect isn't a schema. It needs to be retrieved as 'application/schema+json' or from a '.schema.json' file.`);
  }

  const { definedDialect } = metaSchema;
  if (!definedDialect) {
    throw Error(`The meta-schema for the '${relativeFileUrl(uri)}' dialect doesn't define a dialect (with '$vocabulary', for example). Add it to the 'dialects' option of jsonSchemaConfig.`);
  }

  const { unsupportedVocabularies, ...definition } = definedDialect;
  if (unsupportedVocabularies) {
    throw Error(`The meta-schema for the '${relativeFileUrl(uri)}' dialect requires vocabularies that aren't supported: ${unsupportedVocabularies.map((name) => `'${name}'`).join(", ")}. Add them to the 'vocabularies' option of jsonSchemaConfig.`);
  }

  // The dialect is identified by whichever URI found the meta-schema
  const dialect = withValidateFormats({ ...definition, uri }, definitionsOf(session.config));
  dialects[uri] = dialect;
  return dialect;
};
