import { outputErrorMessage } from "../output/validation-error.js";
import { BASIC } from "../output/basic.js";
import { annotatorFor, validatorFor } from "../operations/validate-compiled.js";

/**
 * @import * as API from "./validate.d.ts"
 */

/** @type typeof API.jsonSchemaValidate */
export function jsonSchemaValidate(options) {
  return (tree, file) => {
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
      const message = file.message(outputErrorMessage(error), {
        place: error.place,
        ruleId: error.ruleId,
        source: error.source
      });
      message.fatal = true;
    }
  };
}
