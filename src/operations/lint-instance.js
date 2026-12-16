import { VFile } from "vfile";
import { jsonPointerGet } from "@hyperjump/browser";
import { SchemaError } from "../schema/schema-error.js";
import { toSchemaMessage } from "../schema/resolve-text.js";
import { locationOf } from "../schema/location-of.js";
import { compile } from "./compile.js";
import { annotatorFor } from "./validate-compiled.js";
import { BASIC } from "../output/basic.js";
import { outputErrorMessage } from "../output/validation-error.js";
import { linter } from "./linter.js";

/**
 * @import { Iri } from "@hyperjump/uri"
 * @import { JsonDocumentNode, JsonNode } from "@hyperjump/browser"
 * @import { SchemaMessage } from "../schema/schema-error.d.ts"
 * @import { BasicOutput, OutputError } from "../output/output-format.d.ts"
 * @import { JsonSchemaConfig } from "../json-schema.d.ts"
 * @import { DocumentSource } from "./document-source.d.ts"
 * @import * as API from "./lint.d.ts"
 */

// Linting an instance, which `lint` loads when the document is one, so
// code that only lints schemas doesn't load the compiler and the annotator

/**
 * Validate an instance and annotate it with what's evaluated and the
 * formats it isn't in, then run the rules on it. An invalid instance isn't
 * linted: its errors are the messages.
 *
 * @type (config: JsonSchemaConfig, document: JsonDocumentNode, uri: string, schema: DocumentSource, options: Parameters<typeof API.lint>[2] & {}) => Promise<SchemaMessage[]>
 */
export const lintInstance = async (config, document, uri, schema, options) => {
  let compiled;
  try {
    compiled = await compile(config, /** @type any */ (schema), options);
  } catch (error) {
    if (error instanceof SchemaError) {
      return error.messages;
    }
    throw error;
  }

  const root = /** @type JsonNode */ (document.children[0]);
  const { output } = annotatorFor(compiled, { input: "node", output: BASIC, evaluated: true, formats: true })(root);
  const { valid, errors } = /** @type BasicOutput */ (output);
  if (!valid) {
    return errors.map((error) => errorMessage(error, uri, root));
  }

  const file = new VFile();
  await (await linter(options.plugins)).run(/** @type any */ (document), file);
  return file.messages.map((message) => toSchemaMessage(message, /** @type Iri */ (uri), message.fatal ? "error" : "warn"));
};

/** @type (error: OutputError, uri: string, root: JsonNode) => SchemaMessage */
const errorMessage = (error, uri, root) => {
  /** @type SchemaMessage */
  const message = {
    source: error.source,
    ruleId: error.ruleId,
    severity: "error",
    uri: /** @type Iri */ (uri),
    place: error.place,
    message: outputErrorMessage(error)
  };
  if ("instanceLocation" in error) {
    const location = locationOf(nodeAt(root, error.instanceLocation));
    if (location !== undefined) {
      message.location = location;
    }
  }
  return message;
};

/** @type (root: JsonNode, pointer: string) => JsonNode | undefined */
const nodeAt = (root, pointer) => {
  try {
    return /** @type JsonNode */ (jsonPointerGet(pointer, root));
  } catch {
    return undefined;
  }
};
