import { fromJs, fromJson, jsonSyntaxErrorMessage, jsonWarningMessage } from "@hyperjump/browser";
import { resolveSchema } from "./resolve.js";
import { SchemaError } from "./schema-error.js";
import { noUrl } from "../identifiers.js";
import { locationOf } from "./location-of.js";

/**
 * @import { VFileMessage } from "vfile-message"
 * @import { Json, JsonDocumentNode, JsonWarning } from "@hyperjump/browser"
 * @import { JsonSchemaDocumentNode } from "./schema-ast.d.ts"
 * @import { SchemaMessage } from "./schema-error.d.ts"
 * @import { AbsoluteIri, Iri } from "@hyperjump/uri"
 * @import { Hyperjump } from "@hyperjump/browser"
 * @import { JsonSchemaConfig } from "../json-schema.d.ts"
 */

/**
 * Parse and resolve a schema document, for a schema that's retrieved or in a
 * registry. A syntax error the parser recovers from doesn't stop it, so
 * every problem in the document is found. A registry entry's `origin` is on
 * the document and its problems. `redirectedFrom` are the URIs that
 * redirected to a schema that's retrieved.
 *
 * @type (text: string, session: Hyperjump<JsonSchemaConfig>, uri: AbsoluteIri, dialectUri: string | undefined, origin?: string, redirectedFrom?: string[]) => Promise<JsonSchemaDocumentNode>
 * @throws SchemaError if the document has any problem, because a schema with
 * problems can't be used reliably
 */
export const resolveSchemaText = async (text, session, uri, dialectUri, origin, redirectedFrom) => {
  const { document, errors, warnings } = fromJson(text, noUrl);

  /** @type SchemaMessage[] */
  const messages = errors.map((error) => ({
    source: error.source,
    ruleId: error.ruleId,
    severity: "error",
    documentUri: uri,
    place: error.place,
    message: jsonSyntaxErrorMessage(error)
  }));

  // A syntax error the parser can't recover from leaves nothing to resolve
  const tree = document.status === "failure" ? undefined : document;
  return resolveTree(tree, messages, session, uri, dialectUri, origin, redirectedFrom, warnings);
};

/**
 * A parser's warning as a message, which doesn't keep a document from
 * being used
 *
 * @type (warning: JsonWarning, uri: Iri) => SchemaMessage
 */
export const warningMessage = (warning, uri) => ({
  source: warning.source,
  ruleId: warning.ruleId,
  severity: "warn",
  documentUri: uri,
  place: warning.place,
  message: jsonWarningMessage(warning)
});

/**
 * Resolve a schema that was added to a registry as a value. Its nodes have
 * no positions, so neither do its problems.
 *
 * @type (value: Json, session: Hyperjump<JsonSchemaConfig>, uri: AbsoluteIri, dialectUri: string | undefined, origin?: string) => Promise<JsonSchemaDocumentNode>
 * @throws SchemaError if the document has any problem
 */
export const resolveSchemaValue = async (value, session, uri, dialectUri, origin) => {
  /** @type JsonDocumentNode */
  const tree = { type: "json-document", status: "success", children: [fromJs(value, noUrl)], comments: [], url: noUrl };
  return resolveTree(tree, [], session, uri, dialectUri, origin);
};

/**
 * A document with the parser's warnings keeps them, and they're with its
 * problems if it has any, so whoever sees one sees the other
 *
 * @type (tree: JsonDocumentNode | undefined, messages: SchemaMessage[], session: Hyperjump<JsonSchemaConfig>, uri: AbsoluteIri, dialectUri: string | undefined, origin?: string, redirectedFrom?: string[], warnings?: JsonWarning[]) => Promise<JsonSchemaDocumentNode>
 */
const resolveTree = async (tree, messages, session, uri, dialectUri, origin, redirectedFrom, warnings = []) => {
  /** @type JsonSchemaDocumentNode | undefined */
  let recovered;
  if (tree !== undefined) {
    const resolved = await resolveSchema(tree, { session, uri, dialectUri, redirectedFrom });
    if (origin !== undefined) {
      resolved.document.origin = origin;
    }

    // Syntax errors are the only problem, so it can't be used, but it can
    // still be linted
    if (messages.length > 0 && resolved.messages.length === 0) {
      recovered = resolved.document;
    }
    messages.push(...resolved.messages);

    if (messages.length === 0) {
      if (warnings.length > 0) {
        resolved.document.warnings = warnings;
      }
      return resolved.document;
    }
  }

  const all = [...messages, ...warnings.map((warning) => warningMessage(warning, uri))];
  const error = new SchemaError(origin === undefined ? all : all.map((message) => ({ ...message, origin })));
  if (recovered !== undefined) {
    // It isn't enumerable, so printing the error doesn't print the tree
    Object.defineProperty(error, "recovered", { value: recovered });
  }
  throw error;
};

/**
 * The document a `SchemaError` is about, if its only errors are syntax errors
 * the parser recovered from. It isn't part of the API.
 *
 * @type (error: SchemaError) => JsonSchemaDocumentNode | undefined
 */
export const recoveredDocument = (error) => /** @type {{ recovered?: JsonSchemaDocumentNode }} */ (error).recovered;

/**
 * A message on a file as plain data
 *
 * @type (message: VFileMessage, uri: Iri, severity: SchemaMessage["severity"], origin?: string) => SchemaMessage
 */
export const toSchemaMessage = (message, uri, severity, origin) => {
  /** @type SchemaMessage */
  const schemaMessage = {
    source: message.source ?? "json-schema",
    ruleId: message.ruleId ?? "",
    severity: severity,
    documentUri: uri,
    message: message.reason
  };
  // A schema or instance that isn't JSON text has no position
  if (message.place !== undefined) {
    schemaMessage.place = message.place;
  }
  // The innermost node that has one: a property name has none, so a rule
  // that reports one gives its property before it
  const location = message.ancestors?.reduceRight((/** @type string | undefined */ found, node) => found ?? locationOf(node), undefined);
  if (location !== undefined) {
    schemaMessage.valueLocation = location;
  }
  if (message.url !== undefined) {
    schemaMessage.helpUrl = message.url;
  }
  if (message.cause !== undefined) {
    schemaMessage.cause = message.cause;
  }
  if (origin !== undefined) {
    schemaMessage.origin = origin;
  }
  return schemaMessage;
};
