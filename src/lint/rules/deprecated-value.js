import { instanceLintRule } from "../lint-rule.js";

/**
 * @import { Data, Node } from "unist"
 * @import { JsonDocumentNode, JsonNode, JsonPropertyNode } from "@hyperjump/browser"
 * @import { EvaluationLocation, EvaluationPlugin } from "../../kernel/evaluation-plugin.d.ts"
 * @import { Expression } from "../../kernel/kernel.d.ts"
 * @import { CompiledSchema } from "../../operations/compile.d.ts"
 */

const deprecated = "https://json-schema.org/keyword/deprecated";

/**
 * An annotation says a value is deprecated, but not whether its property is,
 * or only that value, like a `const` in an `anyOf`. That's only worked out
 * if a property has a deprecated value, by evaluating the instance again.
 *
 * @type import("unified-lint-rule").Plugin<JsonDocumentNode, void>
 */
const deprecatedValue = instanceLintRule({ origin: "json-schema-lint:deprecated-value", url: "https://hyperjump.io/json-schema/linting/rules/deprecated-value/", needs: ["annotations"] }, async (tree, file) => {
  // A value that couldn't be parsed isn't `json`, and nothing annotated it
  const root = tree.children[0];
  if (root?.type !== "json") {
    return;
  }

  /** @type Deprecated[] */
  const found = [];
  find(/** @type JsonNode */ (root), undefined, found);

  const compiled = file.data.jsonSchemaCompiled;
  const always = compiled !== undefined && found.some(({ property }) => property !== undefined)
    ? await alwaysDeprecated(compiled, /** @type JsonNode */ (root))
    : new Set();

  for (const { node, property } of found) {
    if (property === undefined) {
      file.message("This value is deprecated", { ancestors: [node] });
    } else if (always.has(node.data)) {
      const nameNode = property.children[0];
      file.message(`'${nameNode.value}' is deprecated`, { ancestors: [property, nameNode] });
    } else {
      file.message(`The value of '${property.children[0].value}' is deprecated`, { ancestors: [node] });
    }
  }
});

/**
 * @typedef {{ node: JsonNode; property?: JsonPropertyNode<unknown> }} Deprecated
 */

/**
 * Find a value and its descendants that a schema deprecates
 *
 * @type (node: JsonNode, property: JsonPropertyNode<unknown> | undefined, found: Deprecated[]) => void
 */
const find = (node, property, found) => {
  if (node.data?.annotations?.get(deprecated)?.includes(true)) {
    found.push({ node, property });
  }

  if (node.jsonType === "array") {
    for (const item of node.children) {
      find(item, undefined, found);
    }
  } else if (node.jsonType === "object") {
    for (const child of node.children) {
      find(child.children[1], child, found);
    }
  }
};

/**
 * The values deprecated by a schema that applies whatever the value is: the
 * one applied to the property, or one it applies with `$ref` or `allOf`. One
 * applied with `anyOf` or `then`, for example, depends on the value.
 *
 * Each is its node's `data`, which its annotations are in. An object that has
 * a name more than once is evaluated as a copy, with the same `data`.
 *
 * The evaluator is loaded when it's needed, so code that only lints schemas
 * doesn't load it.
 *
 * @type (compiled: CompiledSchema, root: JsonNode) => Promise<Set<Data | undefined>>
 */
const alwaysDeprecated = async (compiled, root) => {
  const { validatorFor } = await import("../../operations/validate-compiled.js");

  /** @type Set<Data | undefined> */
  const result = new Set();

  /**
   * `always` is whether everything between the value and here applies
   * whatever the value is. `found` is what's deprecated, which only counts
   * if everything it's in passes.
   *
   * @typedef {{ at: EvaluationLocation; always: boolean; found: Node[] }} State
   */

  /** @type EvaluationPlugin<State, State> */
  const plugin = {
    beforeSchema: (_schema, at, parent) => ({ at, always: parent?.at !== at || parent.always, found: [] }),
    afterSchema: (_schema, _at, valid, state, parent) => {
      if (!valid) {
        return;
      } else if (parent !== undefined) {
        parent.found.push(...state.found);
      } else {
        for (const node of state.found) {
          result.add(node.data);
        }
      }
    },
    beforeKeyword: ({ expression }, at, schema) => ({ at, always: schema.always && appliesAlways(expression), found: [] }),
    afterKeyword: (_keyword, _at, valid, state, schema) => {
      if (valid) {
        schema.found.push(...state.found);
      }
    },
    annotation: ({ keywordUri }, { node }, value, state) => {
      if (keywordUri === deprecated && value === true && state.always && node !== undefined) {
        state.found.push(node);
      }
    }
  };

  validatorFor(compiled, { input: "node", plugins: [plugin] })(root);

  return result;
};

/**
 * Whether a keyword applies its schemas to the value it's given, and
 * annotates it, whatever the value is
 *
 * @type (expression: Expression) => boolean
 */
const appliesAlways = (expression) => {
  switch (expression.op) {
    case "annotate":
    case "apply":
    case "dynamicApply":
    case "inline":
      return true;
    case "all":
      return expression.of.every(appliesAlways);
    default:
      return false;
  }
};

export default deprecatedValue;
