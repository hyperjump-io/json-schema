import { VFile } from "vfile";
import { fromJs, jsonSyntaxErrorMessage, jsonValue, relativeFileUrl } from "@hyperjump/browser";
import { SchemaError } from "../schema/schema-error.js";
import { toSchemaMessage } from "../schema/resolve-text.js";
import { browse, getDialect, hasDialect } from "../session.js";
import { callSession, plainSession } from "./call-session.js";
import { linter } from "./linter.js";
import { isSchemaDocument } from "../schema/schema-nodes.js";
import { resolveId, toId } from "../identifiers.js";

/**
 * @import { AbsoluteIri, Iri, IriReference } from "@hyperjump/uri"
 * @import { JsonDocumentNode, JsonNode } from "@hyperjump/browser"
 * @import { PluggableList } from "unified"
 * @import { JsonSchemaDocumentNode } from "../schema/schema-ast.d.ts"
 * @import { SchemaMessage } from "../schema/schema-error.d.ts"
 * @import { JsonSchemaConfig } from "../json-schema.d.ts"
 * @import * as API from "./lint.d.ts"
 */

/** @type typeof API.lint */
export const lint = async (config, document, options = {}) => {
  // An instance given as a value isn't a schema, so it isn't added to the
  // session's registry
  if (typeof document !== "string" && (options.schema !== undefined || await isInstanceValue(config, document, options))) {
    const uri = toId(`urn:uuid:${crypto.randomUUID()}`);
    const schema = options.schema ?? resolveId(/** @type string */ (/** @type any */ (document).$schema), uri);
    return (await import("./lint-instance.js")).lintInstance(config, instanceDocument(fromJs(document, uri), uri), uri, schema, options);
  }

  const { session, uri } = callSession(config, document, options);

  let browsed;
  try {
    browsed = (await browse(session, uri, { reference: "manual" })).document;
  } catch (error) {
    // A document with problems has no tree to lint
    if (error instanceof SchemaError) {
      return error.messages;
    } else if (isSyntaxError(error, uri)) {
      return [syntaxMessage(/** @type any */ (error).cause, uri)];
    }
    throw error;
  }

  if (isSchemaDocument(browsed)) {
    if (options.schema !== undefined) {
      // A schema's tree is the resolved schema, so the instance is made
      // again from its value, without positions
      const root = browsed.children[0];
      return (await import("./lint-instance.js")).lintInstance(config, instanceDocument(fromJs(jsonValue(/** @type any */ (root)), browsed.url), browsed.url), uri, options.schema, options);
    }

    return lintSchema(browsed, session, options.plugins);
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
  await (await linter(plugins)).run(/** @type any */ (document), file);
  return file.messages.map((message) => toSchemaMessage(message, document.uri, message.fatal ? "error" : "warn", document.origin));
};

/**
 * Whether a value is an instance: its `$schema` names a schema that isn't
 * a dialect. Without one, it's a schema in the default dialect.
 *
 * @type (config: JsonSchemaConfig, value: unknown, options: Parameters<typeof API.lint>[2] & {}) => Promise<boolean>
 */
const isInstanceValue = async (config, value, options) => {
  if (typeof value !== "object" || value === null || Array.isArray(value) || !("$schema" in value) || typeof value.$schema !== "string") {
    return false;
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
  uri: /** @type Iri */ (uri),
  place: error.place,
  message: jsonSyntaxErrorMessage(error)
});
