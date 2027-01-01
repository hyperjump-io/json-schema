import { lintRule as unifiedLintRule } from "unified-lint-rule";
import { visit } from "unist-util-visit";
import unknownKeyword from "../keywords/unknown.js";
import { isReferenceSchema } from "../schema/schema-nodes.js";
import { spanOf } from "./document-order.js";
import { visitKeywords } from "./utilities.js";
import { everyNeed, ruleNeedsKey } from "./rule-needs.js";

/**
 * @import { Node } from "unist"
 * @import { Processor } from "unified"
 * @import { VFile } from "vfile"
 * @import { VFileMessage } from "vfile-message"
 * @import { Meta, Plugin, Rule } from "unified-lint-rule"
 * @import { InstanceRuleMeta, RuleNeed } from "./lint-rule.d.ts"
 * @import { JsonDocumentNode } from "@hyperjump/browser"
 * @import { JsonSchemaDocumentNode, JsonSchemaNode } from "../schema/schema-ast.d.ts"
 */

/**
 * A `$comment` directive. It covers the schema it's in, from `start` to
 * `end` ({@link spanOf}). `enabled` is undefined for a directive that isn't
 * `json-schema-lint-disable` or `json-schema-lint-enable`, which is only
 * reported. `ruleIds` is undefined if it covers every rule.
 *
 * @typedef {{
 *   name: string;
 *   enabled?: boolean;
 *   ruleIds?: string[];
 *   start: number;
 *   end: number;
 *   node: JsonSchemaNode;
 * }} Directive
 */

// `$comment` is a comment in dialects that don't have it too, where it's an
// unknown keyword
const commentUris = ["https://json-schema.org/keyword/comment", `${unknownKeyword.uri}#$comment`];

const directivePrefix = "json-schema-lint-";

/** @type Record<string, boolean> */
const directiveStates = {
  "json-schema-lint-disable": false,
  "json-schema-lint-enable": true
};

/**
 * Every rule reads the same directives, so they're found once per tree
 *
 * @type WeakMap<JsonSchemaDocumentNode, Directive[]>
 */
const directivesByTree = new WeakMap();

/**
 * What a plugin made with `lintRule` has its rule's ID as. It's registered,
 * so a rule made with another copy of this package is found too.
 */
const ruleIdKey = Symbol.for("@hyperjump/json-schema/lint-rule-id");

/**
 * The IDs of the rules made with `lintRule` that a processor was given,
 * including ones that are off. A directive can only name one of these.
 *
 * They're read from the processor's plugins. A rule that's off with
 * `false` is never called, so it can't say it's there, but the processor
 * still has it. unified calls `attachers` private. Nothing else has the
 * plugins that are off.
 *
 * @type (processor: Processor) => Set<string>
 */
const knownRuleIds = (processor) => {
  /** @type Set<string> */
  const known = new Set();
  for (const [plugin] of processor.attachers) {
    const ruleId = /** @type {{ [ruleIdKey]?: unknown }} */ (plugin)[ruleIdKey];
    if (typeof ruleId === "string") {
      known.add(ruleId);
    }
  }
  return known;
};

/**
 * Files whose directives have been checked. The first rule to run checks
 * them, so each problem is reported once.
 *
 * @type WeakSet<VFile>
 */
const checkedFiles = new WeakSet();

/**
 * @template [Option=unknown]
 * @param {Meta | string} meta
 * @param {Rule<JsonSchemaDocumentNode, Option>} rule
 * @returns {Plugin<JsonSchemaDocumentNode, Option>}
 */
export const lintRule = (meta, rule) => {
  const origin = typeof meta === "string" ? meta : meta.origin;
  const ruleId = origin.split(":")[1] ?? origin;
  const plugin = unifiedLintRule(meta, rule);

  /**
   * @this {Processor}
   * @param {Parameters<Plugin<JsonSchemaDocumentNode, Option>>[0]} config
   */
  function attacher(config) {
    const processor = this;
    const transform = plugin.call(this, config);
    if (transform === undefined) {
      return;
    }

    /** @type ReturnType<Plugin<JsonSchemaDocumentNode, Option>> */
    const transformer = (tree, file, next) => {
      // Schema rules and instance rules are in one list, and each kind only
      // lints its own documents
      if (tree.type !== "json-schema-document") {
        next();
        return;
      }

      // Before the rule runs, because `unified-lint-rule` gives every
      // message added while the rule runs the rule's ID
      checkDirectives(tree, file, processor);

      const from = file.messages.length;
      transform(tree, file, (error, ...rest) => {
        if (error === undefined) {
          removeDisabled(tree, file, from, ruleId);
          sortMessages(tree, file, from);
        }
        next(error, ...rest);
      });
    };

    return transformer;
  }

  Object.defineProperty(attacher, "name", { value: origin });
  Object.defineProperty(attacher, ruleIdKey, { value: ruleId });
  return attacher;
};

/**
 * @template [Option=unknown]
 * @param {InstanceRuleMeta | string} meta
 * @param {Rule<JsonDocumentNode, Option>} rule
 * @returns {Plugin<JsonDocumentNode, Option>}
 */
export const instanceLintRule = (meta, rule) => {
  const origin = typeof meta === "string" ? meta : meta.origin;
  const ruleId = origin.split(":")[1] ?? origin;
  const needs = (typeof meta === "string" ? undefined : meta.needs) ?? everyNeed;
  const plugin = unifiedLintRule(meta, rule);

  /**
   * @this {Processor}
   * @param {Parameters<Plugin<JsonDocumentNode, Option>>[0]} config
   */
  function attacher(config) {
    const transform = plugin.call(this, config);
    if (transform === undefined) {
      return;
    }

    /** @type ReturnType<Plugin<JsonDocumentNode, Option>> */
    const transformer = (tree, file, next) => {
      if (tree.type !== "json-document") {
        next();
        return;
      }

      // Without this, it would find nothing, as if nothing were wrong. An
      // instance that wasn't validated has no schema to be wrong about.
      const annotated = file.data.jsonSchemaAnnotated;
      const missing = annotated && needs.find((need) => !annotated.has(need));
      if (missing !== undefined) {
        next(new Error(`The '${ruleId}' rule needs the ${optionsFor[missing]} option of 'jsonSchemaValidate'`));
        return;
      }

      const from = file.messages.length;
      transform(tree, file, (error, ...rest) => {
        if (error === undefined) {
          sortMessages(tree, file, from);
        }
        next(error, ...rest);
      });
    };

    return transformer;
  }

  Object.defineProperty(attacher, "name", { value: origin });
  // A schema's directives can name it, because it's in the same list of
  // rules, though they don't apply to instances
  Object.defineProperty(attacher, ruleIdKey, { value: ruleId });
  Object.defineProperty(attacher, ruleNeedsKey, { value: needs });
  return attacher;
};

/**
 * What gives a rule what it needs, for when it's off
 *
 * @type Record<RuleNeed, string>
 */
const optionsFor = {
  annotations: "'evaluated' or 'formats'",
  evaluated: "'evaluated'",
  formats: "'formats'"
};

/** @type (tree: JsonSchemaDocumentNode) => Directive[] */
const directives = (tree) => {
  let result = directivesByTree.get(tree);
  if (result === undefined) {
    /** @type Directive[] */
    const found = [];
    /** @type (valueNode: JsonSchemaNode, schemaNode: Node) => void */
    const add = (valueNode, schemaNode) => {
      const span = spanOf(tree, schemaNode);
      if (valueNode.jsonType !== "string" || span === undefined) {
        return;
      }

      const [name, ...ruleIds] = valueNode.value.trim().split(/\s+/);
      if (name.startsWith(directivePrefix)) {
        found.push({
          name: name,
          enabled: directiveStates[name],
          ruleIds: ruleIds.length === 0 ? undefined : ruleIds,
          start: span.start,
          end: span.end,
          node: valueNode
        });
      }
    };

    for (const commentUri of commentUris) {
      visitKeywords(tree, commentUri, (keywordNode, schemaNode) => {
        add(keywordNode.children[1], schemaNode);
      });
    }

    // What's next to a `$ref` that replaces its schema (draft-04 through
    // draft-07) isn't a keyword, but a comment is still for its schema
    visit(tree, "jref-reference", (node) => {
      if (!isReferenceSchema(node) || node.toSchema === false) {
        return;
      }

      for (const property of node.children[0].children) {
        if (property.children[0].value === "$comment") {
          add(/** @type JsonSchemaNode */ (property.children[1]), node);
        }
      }
    });

    result = found;
    directivesByTree.set(tree, result);
  }

  return result;
};

/** @type (tree: JsonSchemaDocumentNode, file: VFile, processor: Processor) => void */
const checkDirectives = (tree, file, processor) => {
  if (checkedFiles.has(file)) {
    return;
  }
  checkedFiles.add(file);

  const known = knownRuleIds(processor);

  for (const directive of directives(tree)) {
    if (directive.enabled === undefined) {
      file.message(`Unknown directive '${directive.name}'. Expected 'json-schema-lint-disable' or 'json-schema-lint-enable'.`, {
        ancestors: [directive.node],
        ruleId: "unknown-directive",
        source: "json-schema-lint"
      });
      continue;
    }

    for (const ruleId of directive.ruleIds ?? []) {
      if (!known.has(ruleId)) {
        file.message(`Unknown rule '${ruleId}' in '${directive.name}'`, {
          ancestors: [directive.node],
          ruleId: "unknown-rule",
          source: "json-schema-lint"
        });
      }
    }
  }
};

/**
 * Where what a message is about starts, in the same terms as `spanOf`
 *
 * @type (tree: Node, message: VFileMessage) => number | undefined
 */
const startOf = (tree, { place, ancestors }) => {
  if (place !== undefined) {
    return "start" in place ? place.start.offset : place.offset;
  }

  const node = ancestors?.at(-1);
  return node === undefined ? undefined : spanOf(tree, node)?.start;
};

/**
 * Whether a rule is on at a place in a document. The innermost schema with
 * a directive that covers the rule decides. Rules are on where none does.
 *
 * @type (applicable: Directive[], start: number) => boolean
 */
const isEnabled = (applicable, start) => {
  /** @type Directive | undefined */
  let innermost;
  for (const directive of applicable) {
    if (directive.start <= start && start < directive.end && (innermost === undefined || directive.start >= innermost.start)) {
      innermost = directive;
    }
  }

  return innermost?.enabled ?? true;
};

/**
 * Puts the messages a rule added in document order. Rules that work from
 * what keywords lower to find things in the order the operations are in.
 * The sort is stable, so messages in the same place stay in the order
 * they were found, and ones that aren't about a place go last.
 *
 * @type (tree: Node, file: VFile, from: number) => void
 */
const sortMessages = (tree, file, from) => {
  const sorted = file.messages.slice(from).toSorted((a, b) => {
    return (startOf(tree, a) ?? Infinity) - (startOf(tree, b) ?? Infinity);
  });
  file.messages.splice(from, sorted.length, ...sorted);
};

/** @type (tree: JsonSchemaDocumentNode, file: VFile, from: number, ruleId: string) => void */
const removeDisabled = (tree, file, from, ruleId) => {
  const applicable = directives(tree).filter((directive) => {
    return directive.enabled !== undefined && (directive.ruleIds === undefined || directive.ruleIds.includes(ruleId));
  });
  if (applicable.length === 0) {
    return;
  }

  for (let index = file.messages.length - 1; index >= from; index--) {
    const start = startOf(tree, file.messages[index]);
    if (start !== undefined && !isEnabled(applicable, start)) {
      file.messages.splice(index, 1);
    }
  }
};
