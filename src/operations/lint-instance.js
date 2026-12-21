import { unified } from "unified";
import { VFile } from "vfile";
import { SchemaError } from "../schema/schema-error.js";
import { toSchemaMessage, warningMessage } from "../schema/resolve-text.js";
import { compile } from "./compile.js";
import { jsonSchemaValidate } from "../validate/validate.js";
import { rulesOf } from "./linter.js";

/**
 * @import { Iri } from "@hyperjump/uri"
 * @import { JsonDocumentNode } from "@hyperjump/browser"
 * @import { SchemaMessage } from "../schema/schema-error.d.ts"
 * @import { JsonSchemaConfig } from "../json-schema.d.ts"
 * @import { DocumentSource } from "./document-source.d.ts"
 * @import * as API from "./lint.d.ts"
 */

// Linting an instance, which `lint` loads when the document is one, so
// code that only lints schemas doesn't load the compiler and the annotator

/**
 * Validate an instance and annotate it with what's evaluated and the
 * formats it isn't in, then run the rules on it, as a pipeline does with
 * `jsonSchemaValidate`. An invalid instance isn't annotated, so its errors
 * are what's reported. The parser's warnings come first, as they do in a
 * pipeline, whatever else is reported.
 *
 * @type (config: JsonSchemaConfig, document: JsonDocumentNode, uri: string, schema: DocumentSource, options: Parameters<typeof API.lint>[2] & {}) => Promise<SchemaMessage[]>
 */
export const lintInstance = async (config, document, uri, schema, options) => {
  const warnings = (document.warnings ?? []).map((warning) => warningMessage(warning, /** @type Iri */ (uri)));

  let compiled;
  try {
    compiled = await compile(config, /** @type any */ (schema), options);
  } catch (error) {
    if (error instanceof SchemaError) {
      return [...warnings, ...error.messages];
    }
    throw error;
  }

  const file = new VFile();
  await unified()
    .use(jsonSchemaValidate, { compiled, evaluated: true, formats: true })
    .use(await rulesOf(options.plugins))
    .run(/** @type any */ (document), file);
  return [...warnings, ...file.messages.map((message) => toSchemaMessage(message, /** @type Iri */ (uri), message.fatal ? "error" : "warn"))];
};
