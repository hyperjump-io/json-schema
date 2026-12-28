import { canPass } from "./analysis.js";
import { schemaAt } from "./document.js";

/**
 * @import { JsonSchemaNode } from "../schema/schema-ast.d.ts"
 * @import { Expression } from "../kernel/kernel.d.ts"
 * @import { LintDocument } from "./document.d.ts"
 */

/**
 * Whether no value passes an expression, as far as is known without
 * evaluating it: it's `fail`, or its operations can't pass any type of
 * value together (`canPass`), or it's `all` with one that allows nothing,
 * or `any` or `one` whose every one does, or it applies a schema that
 * allows nothing (`schemaAllowsNothing`), which can be one a reference
 * refers to.
 *
 * @type (document: LintDocument, expression: Expression) => boolean
 */
export const allowsNothing = (document, expression) => {
  switch (expression.op) {
    case "all":
      return expression.of.some((of) => allowsNothing(document, of));
    case "any":
    case "one":
      return expression.of.every((of) => allowsNothing(document, of));
    case "apply":
      return schemaAllowsNothing(document, schemaAt(document, expression.schema));
    default:
      return canPass(expression).size === 0;
  }
};

/**
 * Whether a schema is `false` or its keywords can't pass any type of value
 * together. The schemas its keywords apply aren't followed.
 *
 * @type (document: LintDocument, schemaNode: JsonSchemaNode | undefined) => boolean
 */
export const schemaAllowsNothing = (document, schemaNode) => {
  if (schemaNode?.type !== "json-schema") {
    return false;
  } else if (schemaNode.jsonType === "boolean") {
    return !schemaNode.value;
  }

  const keywords = document.reached.get(schemaNode);
  return keywords !== undefined && canPass({ op: "all", of: keywords.map(({ group }) => group.expression) }).size === 0;
};
