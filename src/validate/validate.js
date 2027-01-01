import { jsonPointerGet } from "@hyperjump/browser";
import { outputErrorMessage } from "../output/validation-error.js";
import { BASIC } from "../output/basic.js";
import { annotatorFor, validatorFor } from "../operations/validate-compiled.js";
import { neededByRules } from "../lint/rule-needs.js";

/**
 * @import { JsonDocumentNode, JsonNode, JsonTolerantNode } from "@hyperjump/browser"
 * @import { RuleNeed } from "../lint/lint-rule.d.ts"
 * @import * as API from "./validate.d.ts"
 */

/** @type typeof API.jsonSchemaValidate */
export function jsonSchemaValidate(options) {
  const processor = this;
  return (tree, file) => {
    const annotated = whatToAnnotate(options, neededByRules(processor));
    file.data.jsonSchemaCompiled = options.compiled;
    file.data.jsonSchemaAnnotated = annotated;

    // A document without a value has a syntax error from the parser
    const node = tree.children[0];
    if (node === undefined) {
      return;
    }

    // Annotating attaches the annotations to the tree's nodes
    const { errors } = annotated.size > 0
      ? annotatorFor(options.compiled, { input: "node", output: BASIC, evaluated: annotated.has("evaluated"), formats: annotated.has("formats") })(node).output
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
 * An option decides, and without it, what the rules need. With both options
 * `false`, nothing is annotated. Anything that's annotated has annotations.
 *
 * @type (options: API.JsonSchemaValidateOptions, needed: Set<RuleNeed>) => Set<RuleNeed>
 */
const whatToAnnotate = ({ evaluated, formats }, needed) => {
  /** @type Set<RuleNeed> */
  const annotated = new Set();
  if (evaluated ?? needed.has("evaluated")) {
    annotated.add("evaluated");
  }
  if (formats ?? needed.has("formats")) {
    annotated.add("formats");
  }
  if (annotated.size > 0 || (needed.size > 0 && !(evaluated === false && formats === false))) {
    annotated.add("annotations");
  }
  return annotated;
};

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
