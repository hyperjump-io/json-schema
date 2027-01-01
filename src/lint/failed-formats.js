import { mapSubexpressions, subexpressions } from "../kernel/kernel.js";
import { validatorOf } from "../operations/evaluators.js";
import { validatorFor } from "../operations/validate-compiled.js";

/**
 * @import { Node } from "unist"
 * @import { JsonNode } from "@hyperjump/browser"
 * @import { EvaluationPlugin } from "../kernel/evaluation-plugin.d.ts"
 * @import { Expression, Kernel, KernelDefinitions } from "../kernel/kernel.d.ts"
 * @import { CompiledSchema } from "../operations/compile.d.ts"
 */

// In a module of its own, so a rule can load it, and the evaluator it needs,
// only for an instance that has something to check

/**
 * The values, and property names, that would make the instance invalid if
 * formats asserted, each with the names of the formats it isn't in. One in
 * an alternative isn't if another alternative passes, like an IPv4 address
 * where a schema allows `ipv4` or `ipv6`. A condition's, like `if`'s, isn't
 * either.
 *
 * @type (compiled: CompiledSchema, root: JsonNode) => Map<Node, Set<string>>
 */
export const failedFormats = (compiled, root) => {
  /** @type Map<Node, Set<string>> */
  const result = new Map();

  /**
   * What failed in a schema or keyword, which only counts if it fails too
   *
   * @typedef {[node: Node, name: string][]} Failed
   */

  /** @type EvaluationPlugin<Failed, { failed: Failed; conditions: ReadonlySet<string> }> */
  const plugin = {
    beforeSchema: () => [],
    afterSchema: ({ absoluteKeywordLocation }, _at, valid, failed, parent) => {
      if (valid || parent?.conditions.has(absoluteKeywordLocation)) {
        return;
      } else if (parent !== undefined) {
        parent.failed.push(...failed);
        return;
      }

      for (const [node, name] of failed) {
        const names = result.get(node) ?? new Set();
        result.set(node, names.add(name));
      }
    },
    beforeKeyword: ({ conditions }) => ({ failed: [], conditions }),
    afterKeyword: ({ expression }, { node }, valid, { failed }, schema) => {
      if (valid) {
        return;
      }

      schema.push(...failed);
      if (node !== undefined) {
        for (const name of formatsIn(expression)) {
          // A keyword that isn't `format` can have one that didn't fail
          if (node.data?.invalidFormats?.includes(name)) {
            schema.push([node, name]);
          }
        }
      }
    }
  };

  const asserting = validatorOf(compiled).mapKernel(withAssertingFormats);
  validatorFor(/** @type CompiledSchema */ (/** @type unknown */ (asserting)), { input: "node", plugins: [plugin] })(root);

  return result;
};

/** @type (expression: Expression) => string[] */
const formatsIn = (expression) => {
  return expression.op === "format" ? [expression.name] : subexpressions(expression).flatMap(formatsIn);
};

/**
 * The kernel with every format that has a definition asserting
 *
 * @type (kernel: Kernel, definitions: KernelDefinitions) => Kernel
 */
const withAssertingFormats = (kernel, { formats }) => {
  /** @type (expression: Expression) => Expression */
  const asserting = (expression) => {
    return expression.op === "format"
      ? { ...expression, assert: expression.assert || (expression.uri !== null && expression.uri in formats) }
      : mapSubexpressions(expression, asserting);
  };

  /** @type Kernel["schemas"] */
  const schemas = {};
  for (const [handle, schema] of Object.entries(kernel.schemas)) {
    schemas[handle] = typeof schema === "boolean"
      ? schema
      : { ...schema, keywords: schema.keywords.map((group) => ({ ...group, expression: asserting(group.expression) })) };
  }
  return { ...kernel, schemas };
};
