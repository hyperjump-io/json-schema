import { subexpressions } from "../kernel/kernel.js";
import { validatorOf } from "../operations/evaluators.js";
import { validatorFor } from "../operations/validate-compiled.js";

/**
 * @import { Data, Node } from "unist"
 * @import { JsonNode } from "@hyperjump/browser"
 * @import { EvaluationPlugin } from "../kernel/evaluation-plugin.d.ts"
 * @import { Expression, Kernel, Op } from "../kernel/kernel.d.ts"
 * @import { CompiledSchema } from "../operations/compile.d.ts"
 */

// In a module of its own, so a rule can load it, and the evaluator it needs,
// only for an instance that has something to report

/**
 * What the schemas an object or array passes say about it
 *
 * @typedef {{
 *   isAnything: boolean;
 *   isSpelledOut: boolean;
 *   hasChildren: boolean;
 *   propertyNames: string[];
 * }} Description
 *
 * - `isAnything`: They only annotate it, if there are any
 * - `isSpelledOut`: One is its whole value, like `const`
 * - `hasChildren`: One has a schema for its properties or items
 * - `propertyNames`: The names of the properties they have schemas for
 */

/**
 * A function that describes the objects and arrays in an instance
 *
 * @type (compiled: CompiledSchema, root: JsonNode) => (node: JsonNode) => Description
 */
export const descriptions = (compiled, root) => {
  // An optimized expression can leave out what has no effect, like a
  // property whose schema is `true`
  const expressions = expressionsOf(validatorOf(compiled).kernel);

  // By each node's `data`, which is there because it's annotated. An object
  // that has a name more than once is evaluated as a copy, with the same
  // `data`.
  /** @type Map<Data | undefined, Expression[]> */
  const applied = new Map();

  /**
   * The keywords evaluated in a schema or keyword, by location, which only
   * count if it passes
   *
   * @typedef {[node: Node, location: string][]} Evaluated
   */

  /** @type EvaluationPlugin<Evaluated, Evaluated> */
  const plugin = {
    beforeSchema: () => [],
    afterSchema: (_schema, _at, valid, evaluated, parent) => {
      if (!valid) {
        return;
      } else if (parent !== undefined) {
        parent.push(...evaluated);
        return;
      }

      for (const [node, location] of evaluated) {
        const expression = /** @type Expression */ (expressions.get(location));
        const others = applied.get(node.data);
        if (others === undefined) {
          applied.set(node.data, [expression]);
        } else {
          others.push(expression);
        }
      }
    },
    beforeKeyword: () => [],
    afterKeyword: ({ absoluteKeywordLocation }, { node }, valid, evaluated, schema) => {
      if (valid) {
        schema.push(...evaluated);
        if (node?.type === "json" && (node.jsonType === "object" || node.jsonType === "array")) {
          schema.push([node, absoluteKeywordLocation]);
        }
      }
    }
  };
  validatorFor(compiled, { input: "node", plugins: [plugin] })(root);

  return (node) => {
    const expressions = applied.get(node.data) ?? [];
    const all = expressions.flatMap(withSubexpressions);
    const childOps = node.jsonType === "array" ? itemOps : propertyOps;
    return {
      isAnything: all.every(({ op }) => saysNothing.has(op)),
      isSpelledOut: expressions.some(({ op }) => op === "equals" || op === "oneOfValues"),
      hasChildren: all.some(({ op }) => childOps.has(op)),
      propertyNames: all.flatMap((expression) => expression.op === "property" ? [expression.name] : [])
    };
  };
};

/** @type Set<Op> */
const propertyOps = new Set(["property", "eachProperty"]);

/** @type Set<Op> */
const itemOps = new Set(["item", "eachItem", "contains", "itemSequence"]);

/**
 * Operations that don't say anything about a value themselves. What `apply`
 * applies is evaluated on the same value, so it says it.
 *
 * @type Set<Op>
 */
const saysNothing = new Set(["pass", "annotate", "all", "any", "one", "apply", "dynamicApply"]);

/** @type (expression: Expression) => Expression[] */
const withSubexpressions = (expression) => [expression, ...subexpressions(expression).flatMap(withSubexpressions)];

/** @type (kernel: Kernel) => Map<string, Expression> */
const expressionsOf = (kernel) => {
  const expressions = new Map();
  for (const schema of Object.values(kernel.schemas)) {
    if (typeof schema !== "boolean") {
      for (const { location, expression } of schema.keywords) {
        expressions.set(location, expression);
      }
    }
  }
  return expressions;
};
