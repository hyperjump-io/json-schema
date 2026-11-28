import { relativeFileUrl } from "@hyperjump/browser";
import { SchemaError } from "../schema/schema-error.js";
import { isReferenceSchema, isSchemaDocument } from "../schema/schema-nodes.js";
import { browse } from "../session.js";

/**
 * @import { Target } from "@hyperjump/browser"
 * @import { JsonSchemaNode } from "../schema/schema-ast.d.ts"
 * @import * as API from "./find-schema.d.ts"
 */

/** @type typeof API.findSchema */
export const findSchema = async (session, uri, options = {}) => {
  try {
    // The reference is followed from the document it's in, so a resource
    // in that document is found there. What's found isn't followed,
    // because lint reports on references as they're written.
    const { document, node } = /** @type Target */ (await browse(session, uri, { referencedFrom: options.from, reference: "manual" }));
    const schemaNode = /** @type JsonSchemaNode */ (node);
    const isSchema = schemaNode.type === "json-schema" || (isReferenceSchema(schemaNode) && schemaNode.toSchema !== false);
    if (!isSchemaDocument(document) || !isSchema) {
      // What's there is still what a reference that isn't to a schema finds
      const reason = Error(`'${relativeFileUrl(uri)}' isn't a schema`, { cause: { code: "ERR_NOT_A_SCHEMA" } });
      return { status: "not-a-schema", document, node, reason };
    }

    return { status: "found", document, node: schemaNode };
  } catch (error) {
    if (error instanceof SchemaError) {
      return { status: "unknown", reason: error };
    }

    const code = codeOf(error);
    if (code === undefined) {
      throw error;
    }
    return { status: isMissing(error) ? "missing" : "unknown", reason: /** @type Error */ (error) };
  }
};

/**
 * Why something failed, to code: its `cause.code`, which every failure to
 * retrieve or read a document has. An error without one isn't about
 * finding the schema.
 *
 * @type (error: unknown) => string | undefined
 */
const codeOf = (error) => {
  const cause = error instanceof Error ? /** @type {{ code?: unknown } | undefined} */ (error.cause) : undefined;
  return typeof cause?.code === "string" ? cause.code : undefined;
};

/**
 * Whether it failed because there's no schema there, rather than because
 * it couldn't be told: a file that doesn't exist, a 404 or 410, or a
 * fragment that doesn't identify anything. Anything else, like a refusal by
 * `allowRetrieval`, doesn't say whether there's anything there.
 *
 * @type (error: unknown) => boolean
 */
const isMissing = (error) => {
  const { code, status } = /** @type {{ code: string, status?: number }} */ (/** @type Error */ (error).cause);
  return code === "ENOENT" || code === "ENOTDIR" || (code === "ERR_HTTP_STATUS" && (status === 404 || status === 410))
    || code === "ERR_ANCHOR_NOT_FOUND" || code.startsWith("ERR_POINTER_");
};
