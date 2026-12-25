import { unified } from "unified";
import { VFile } from "vfile";
import { appendToLocation, fromJs, jsonSyntaxErrorMessage, relativeFileUrl } from "@hyperjump/browser";
import { SchemaError } from "../schema/schema-error.js";
import { recoveredDocument, toSchemaMessage, warningMessage } from "../schema/resolve-text.js";
import { browse, getDialect, hasDialect } from "../session.js";
import { callSession, plainSession } from "./call-session.js";
import { rulesOf } from "./linter.js";
import { isSchemaDocument } from "../schema/schema-nodes.js";
import { resolveId, toId } from "../identifiers.js";

/**
 * @import { AbsoluteIri, Iri, IriReference } from "@hyperjump/uri"
 * @import { JsonDocumentNode, JsonNode } from "@hyperjump/browser"
 * @import { PluggableList } from "unified"
 * @import { JsonSchemaDocumentNode, JsonSchemaNode } from "../schema/schema-ast.d.ts"
 * @import { SchemaMessage } from "../schema/schema-error.d.ts"
 * @import { JsonSchemaConfig } from "../json-schema.d.ts"
 * @import * as API from "./lint.d.ts"
 */

/** @type typeof API.lint */
export const lint = async (config, document, options = {}) => {
  // An instance given as a value isn't a schema, so it isn't added to the
  // session's registry. A value whose `$schema` is a dialect is a schema,
  // and with the `schema` option, an instance too.
  if (typeof document !== "string" && await isInstanceValue(config, document, options)) {
    const uri = toId(`urn:uuid:${crypto.randomUUID()}`);
    const schema = options.schema ?? resolveId(/** @type string */ (/** @type any */ (document).$schema), uri);
    return (await import("./lint-instance.js")).lintInstance(config, instanceDocument(fromJs(document, uri), uri), uri, schema, options);
  }

  const { session, uri } = callSession(config, document, options);

  let browsed;
  /** @type SchemaMessage[] */
  let syntaxErrors = [];
  try {
    browsed = (await browse(session, uri, { reference: "manual" })).document;
  } catch (error) {
    // A schema with problems isn't linted, unless they're only syntax errors
    // the parser recovered from
    if (error instanceof SchemaError) {
      browsed = recoveredDocument(error);
      if (browsed === undefined) {
        return error.messages;
      }
      syntaxErrors = error.messages;
    } else if (isSyntaxError(error, uri)) {
      return [syntaxMessage(/** @type any */ (error).cause, uri)];
    } else {
      throw error;
    }
  }

  if (isSchemaDocument(browsed)) {
    const messages = [...syntaxErrors, ...await lintSchema(browsed, session, options.plugins)];
    if (options.schema === undefined) {
      return messages;
    }

    // With the `schema` option, a schema is an instance of that schema
    // too. Its tree is the session's resolved schema, so the instance is a
    // copy of it as plain JSON, which keeps its positions.
    const root = instanceDocument(plainJson(/** @type JsonSchemaNode */ (browsed.children[0]), `${browsed.url}#`), browsed.url);
    return [...messages, ...await (await import("./lint-instance.js")).lintInstance(config, root, uri, options.schema, options)];
  }

  // Text whose `$schema` isn't a dialect is JSON: an instance of the schema
  // its `$schema` names
  const jsonDocument = /** @type JsonDocumentNode */ (/** @type unknown */ (browsed));
  const schema = options.schema ?? instanceSchemaOf(jsonDocument);
  if (schema === undefined) {
    throw Error(`'${relativeFileUrl(/** @type IriReference */ (uri))}' isn't a schema, and it doesn't say what it's an instance of. Give its schema with the 'schema' option.`, { cause: { code: "ERR_NOT_A_SCHEMA" } });
  }
  return (await import("./lint-instance.js")).lintInstance(config, jsonDocument, uri, schema, options);
};

/**
 * @type (document: JsonSchemaDocumentNode, session: ReturnType<typeof callSession>["session"], plugins: PluggableList | undefined) => Promise<SchemaMessage[]>
 */
const lintSchema = async (document, session, plugins) => {
  const file = new VFile({ data: { jsonSchemaSession: session } });
  await unified()
    .use(await rulesOf(plugins))
    .run(/** @type any */ (document), file);
  // The parser's warnings come first, as they do in a pipeline
  const warnings = (document.warnings ?? []).map((warning) => warningMessage(warning, document.uri));
  const messages = file.messages.map((message) => toSchemaMessage(message, document.uri, message.fatal ? "error" : "warn"));
  return [...warnings, ...messages].map((message) => document.origin === undefined ? message : { ...message, origin: document.origin });
};

/**
 * Whether a value is only an instance: its `$schema` names a schema that
 * isn't a dialect, or it has no `$schema` and the `schema` option says
 * what it's an instance of. Without either, it's a schema in the default
 * dialect.
 *
 * @type (config: JsonSchemaConfig, value: unknown, options: Parameters<typeof API.lint>[2] & {}) => Promise<boolean>
 */
const isInstanceValue = async (config, value, options) => {
  if (typeof value !== "object" || value === null || Array.isArray(value) || !("$schema" in value) || typeof value.$schema !== "string") {
    return options.schema !== undefined;
  }

  const session = plainSession(config, options);
  if (hasDialect(session, value.$schema)) {
    return false;
  }
  try {
    await getDialect(session, value.$schema);
    return false;
  } catch {
    return true;
  }
};

/**
 * The schema a JSON document's `$schema` names, resolved against its URL
 *
 * @type (document: JsonDocumentNode) => string | undefined
 */
const instanceSchemaOf = (document) => {
  const root = document.children[0];
  if (root?.type !== "json" || root.jsonType !== "object") {
    return;
  }

  for (const property of root.children) {
    const [name, value] = property.children;
    if (name.value === "$schema" && value.type === "json" && value.jsonType === "string") {
      return resolveId(value.value, /** @type AbsoluteIri */ (document.url));
    }
  }
};

/**
 * A schema tree as the plain JSON it's written as: every node is `json`, a
 * reference is the JSON it's written as, and locations are the document's
 * URL and a JSON Pointer instead of each schema resource's. Positions are
 * kept. The schema tree isn't changed, so annotating the copy doesn't
 * write into the session's cache.
 *
 * @type (node: JsonSchemaNode, location: string) => JsonNode
 */
const plainJson = (node, location) => {
  if (node.type === "jref-reference") {
    return plainJson(node.children[0], location);
  }

  switch (node.jsonType) {
    case "object":
      return {
        type: "json",
        jsonType: "object",
        children: node.children.map(({ children: [name, value], position }) => ({
          type: "json-property",
          children: [{ ...name, data: undefined }, plainJson(value, appendToLocation(name.value, location))],
          position
        })),
        location,
        position: node.position,
        ...node.duplicateNames && { duplicateNames: true }
      };
    case "array":
      return {
        type: "json",
        jsonType: "array",
        children: node.children.map((item, index) => plainJson(item, `${location}/${index}`)),
        location,
        position: node.position
      };
    default:
      return /** @type JsonNode */ ({ type: "json", jsonType: node.jsonType, value: node.value, location, position: node.position });
  }
};

/** @type (root: JsonNode, url: string) => JsonDocumentNode */
const instanceDocument = (root, url) => ({ type: "json-document", status: "success", children: [root], comments: [], url });

/**
 * A syntax error in the document being linted, which browser throws
 *
 * @type (error: unknown, uri: string) => boolean
 */
const isSyntaxError = (error, uri) => {
  return error instanceof SyntaxError && /** @type any */ (error).cause?.code === "ERR_SYNTAX" && toId(/** @type any */ (error).url) === toId(uri);
};

/** @type (error: any, uri: string) => SchemaMessage */
const syntaxMessage = (error, uri) => ({
  source: "json",
  ruleId: error.ruleId,
  severity: "error",
  documentUri: /** @type Iri */ (uri),
  place: error.place,
  message: jsonSyntaxErrorMessage(error)
});
