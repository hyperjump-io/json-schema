import type { Meta, Plugin, Rule } from "unified-lint-rule";
import type { JsonDocumentNode } from "@hyperjump/browser";
import type { JsonSchemaDocumentNode } from "../schema/schema-ast.d.ts";

/**
 * Makes a lint rule. It's `unified-lint-rule`'s `lintRule`, so the rule's
 * config is a severity and its options, and its origin
 * (`<source>:<ruleId>`) identifies its messages.
 *
 * It also applies configuration comments. A `$comment` that starts with
 * `json-schema-lint-disable` turns rules off for the schema it's in,
 * including its subschemas, and one that starts with
 * `json-schema-lint-enable` turns them back on. Rule IDs after it, separated
 * by spaces, are the rules it covers. Without any, it covers every rule. A
 * rule is named by its rule ID, without its source. The innermost schema
 * with a directive that covers a rule decides whether it's on.
 *
 * ```json
 * {
 *   "$comment": "json-schema-lint-disable missing-sibling",
 *   "then": true,
 *   "properties": {
 *     "foo": { "$comment": "json-schema-lint-enable missing-sibling", "then": true }
 *   }
 * }
 * ```
 *
 * `$comment` is a comment in every dialect, including ones without it, such
 * as draft-04, where it's an unknown keyword.
 *
 * A directive that names a rule that isn't used is a warning
 * (`unknown-rule`), and so is a `$comment` that starts with
 * `json-schema-lint-` but isn't a directive (`unknown-directive`). A rule is
 * used if it's made with this function and added to the processor, even if
 * it's off.
 *
 * Directives are applied to each rule's messages as it finishes, so they
 * work whatever order rules are used in. A message has to have the node it's
 * about (`ancestors`) or a position (`place`) to be turned off. A schema
 * given as a value has no positions, so there it has to have the node. A
 * rule made with `unified-lint-rule` directly ignores directives.
 *
 * Then the rule's messages are put in document order, by where they start,
 * so a rule can report things in whatever order it finds them. Messages in
 * the same place stay in the order they were reported, and ones with
 * neither a node nor a position go last.
 *
 * Schema rules and instance rules can be in the same list of plugins, so a
 * rule made with this function does nothing on an instance's tree. A rule
 * made with `unified-lint-rule` directly runs on both.
 */
export const lintRule: <Option = unknown>(meta: Meta | string, rule: Rule<JsonSchemaDocumentNode, Option>) => Plugin<JsonSchemaDocumentNode, Option>;

/**
 * What an instance rule reads from the tree, which `jsonSchemaValidate`
 * annotates it with:
 *
 * - `annotations`: `data.annotations`
 * - `evaluated`: `data.evaluated`
 * - `formats`: `data.invalidFormats`
 */
export type RuleNeed = "annotations" | "evaluated" | "formats";

export type InstanceRuleMeta = Meta & {
  /**
   * What the rule reads from the tree. `jsonSchemaValidate` annotates the
   * tree with what the rules after it need. By default, a rule needs
   * everything, which is slower. One that reads only values needs `[]`.
   */
  needs?: readonly RuleNeed[];
};

/**
 * Makes a lint rule for instances, which `lint` runs on an instance's JSON
 * AST after it's validated and annotated with what's evaluated
 * (`data.evaluated`). Rules read `data.annotations` and `data.evaluated`
 * by keyword URI. An instance that isn't valid isn't annotated, so a rule
 * that reads them finds nothing in it. Rules still run on it, as they do
 * after `jsonSchemaValidate` in a pipeline.
 *
 * If `jsonSchemaValidate` was told not to annotate what the rule needs, the
 * rule fails the file with an error, because it would find nothing.
 *
 * It's `unified-lint-rule`'s `lintRule`, like {@link lintRule}, and it does
 * nothing on a schema's tree. It doesn't apply configuration comments,
 * because an instance's `$comment` is data. Its messages are put in
 * document order, like a schema rule's. Report a node with
 * `file.message(reason, { ancestors: [node] })`, so the message has its
 * position and, in `lint`'s results, its `valueLocation`.
 */
export const instanceLintRule: <Option = unknown>(meta: InstanceRuleMeta | string, rule: Rule<JsonDocumentNode, Option>) => Plugin<JsonDocumentNode, Option>;
