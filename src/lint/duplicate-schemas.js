import { visit } from "unist-util-visit";
import { isWhollyLowered } from "./applied.js";
import { dynamicResources } from "./dynamic-scope.js";
import { hasAny, referableSchemas } from "./referable.js";
import { expressionFingerprint, sameExpression } from "./same-schema.js";

/**
 * @import { Node } from "unist"
 * @import { Expression } from "../kernel/kernel.d.ts"
 * @import { JsonSchemaKeywordNode, JsonSchemaNode } from "../schema/schema-ast.d.ts"
 * @import { LintDocument } from "./document.d.ts"
 */

/**
 * A schema in a keyword whose group is `all`, `any`, or `one` of the schemas
 * it applies (`allOf`, `anyOf`, `oneOf`) that's the same as one before it
 * (`sameExpression`), with the keyword, where the schema is, and what
 * applies it. A group of
 * a schema that's applied to nothing else is the schema itself, so it isn't
 * a duplicate.
 *
 * In `all` and `any`, a duplicate is one to leave out. If something refers
 * to the later one or into it, or could by a name
 * ({@link referableSchemas}), an earlier one that nothing refers to is the
 * duplicate instead, and neither is if something could refer to both.
 *
 * @typedef {{ op: "all" | "any" | "one"; keywordNode: JsonSchemaKeywordNode; node: Node; expression: Expression }} Duplicate
 *
 * @type (document: LintDocument) => Duplicate[]
 */
export const duplicateSchemas = (document) => {
  const { tree, schemas: lowered } = document;
  // A schema with a keyword that wasn't lowered isn't known, so it's the
  // same only as itself
  /** @type Map<string, JsonSchemaNode> */
  const schemaNodes = new Map();
  visit(tree, "json-schema", (node) => {
    const schemaNode = /** @type JsonSchemaNode */ (node);
    const keywords = lowered.get(schemaNode);
    if (keywords === undefined || isWhollyLowered(document, schemaNode, keywords)) {
      schemaNodes.set(schemaNode.location, schemaNode);
    }
  });
  const same = sameExpression(lowered, schemaNodes, dynamicResources(tree));
  const fingerprint = expressionFingerprint(lowered, schemaNodes);
  const referable = referableSchemas(document);

  /** @type Duplicate[] */
  const duplicates = [];
  for (const keywords of lowered.values()) {
    for (const { group, keywordNode } of keywords) {
      const { expression } = group;
      if ((expression.op !== "all" && expression.op !== "any" && expression.op !== "one") || !expression.of.every(({ op }) => op === "apply")) {
        continue;
      }

      // Each schema is where it is in the keyword's value, if that's an array of them
      const valueNode = keywordNode.children[1];
      const itemNodes = valueNode.jsonType === "array" && valueNode.children.length === expression.of.length ? valueNode.children : undefined;
      /** @type (index: number) => Node */
      const nodeOf = (index) => itemNodes?.[index] ?? keywordNode;
      // Whether something refers to a schema or into it, or could by a
      // name, so leaving it out breaks the reference
      /** @type (index: number) => boolean */
      const isReferable = (index) => hasAny(nodeOf(index), referable);

      // Only the earlier schemas with the same fingerprint are compared,
      // so a long `anyOf` doesn't have every pair compared
      /** @type Map<number, number[]> */
      const earlier = new Map();
      /** @type Set<number> */
      const reported = new Set();
      for (const [index, of] of expression.of.entries()) {
        const key = fingerprint(of);
        const alike = earlier.get(key) ?? [];
        const others = alike.filter((other) => same(expression.of[other], of));
        if (others.length > 0) {
          // The later one is the duplicate. In `allOf` and `anyOf` it's
          // the one to leave out, so if it's referable, an earlier one
          // that isn't is reported instead, and none if they all are.
          const duplicate = expression.op === "one" || !isReferable(index)
            ? index
            : others.find((other) => !reported.has(other) && !isReferable(other));
          if (duplicate !== undefined) {
            reported.add(duplicate);
            duplicates.push({ op: expression.op, keywordNode, node: nodeOf(duplicate), expression: expression.of[duplicate] });
          }
        }
        alike.push(index);
        earlier.set(key, alike);
      }
    }
  }
  return duplicates;
};
