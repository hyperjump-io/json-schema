import { jsonPointerGet } from "@hyperjump/browser";
import { outputErrorMessage } from "../output/validation-error.js";
import { BASIC } from "../output/basic.js";
import { annotatorFor, validatorFor } from "../operations/validate-compiled.js";

/**
 * @import { JsonDocumentNode, JsonNode, JsonTolerantNode } from "@hyperjump/browser"
 * @import * as API from "./validate.d.ts"
 */

/** @type typeof API.jsonSchemaValidate */
export function jsonSchemaValidate(options) {
  return (tree, file) => {
    file.data.jsonSchemaCompiled = options.compiled;

    // A document without a value has a syntax error from the parser
    const node = tree.children[0];
    if (node === undefined) {
      return;
    }

    // Annotating attaches the annotations to the tree's nodes
    const { errors } = options.evaluated || options.formats
      ? annotatorFor(options.compiled, { input: "node", output: BASIC, evaluated: options.evaluated, formats: options.formats })(node).output
      : validatorFor(options.compiled, { input: "node", output: BASIC })(node);
    for (const error of errors) {
      // The failing value is the message's ancestor, so it has its location
      const value = "instanceLocation" in error ? valueAt(node, error.instanceLocation) : undefined;
      const message = file.message(outputErrorMessage(error), {
        ancestors: value === undefined ? undefined : [value],
        place: error.place,
        ruleId: error.ruleId,
        source: error.source
      });
      message.fatal = true;
    }
  };
}

/**
 * The value a validation error's `instanceLocation` points to. A document
 * the parser recovered from can be missing it.
 *
 * @type (root: JsonDocumentNode["children"][number], pointer: string) => JsonNode | undefined
 */
const valueAt = (root, pointer) => {
  try {
    return /** @type JsonNode | undefined */ (jsonPointerGet(pointer, /** @type JsonTolerantNode */ (root)));
  } catch {
    return undefined;
  }
};
