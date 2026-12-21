import { mapSubexpressions } from "./kernel.js";

/**
 * @import { Expression, Kernel } from "./kernel.d.ts"
 */

/**
 * Rewrite every keyword group's expression to its normal form
 * (`design/specs/kernel/normal-form.md`), so everything after only sees one
 * form of each meaning. Nothing can observe these rewrites, plugins included, so they always
 * apply. A group's expression can become `pass`, but the group stays,
 * because plugins see it.
 *
 * @type (kernel: Kernel) => Kernel
 */
export const normalize = (kernel) => {
  /** @type Kernel["schemas"] */
  const schemas = {};
  for (const handle in kernel.schemas) {
    const schema = kernel.schemas[handle];
    schemas[handle] = typeof schema === "boolean"
      ? schema
      : { ...schema, keywords: schema.keywords.map((group) => ({ ...group, expression: normalForm(group.expression) })) };
  }

  return { ...kernel, schemas };
};

/**
 * An expression in normal form, by the rules in
 * `design/specs/kernel/normal-form.md`
 *
 * @type (expression: Expression) => Expression
 */
export const normalForm = (expression) => {
  switch (expression.op) {
    case "all":
    case "any": {
      const { op } = expression;
      const identity = op === "all" ? "pass" : "fail";

      /** @type Expression[] */
      const of = [];
      for (const subexpression of expression.of.map(normalForm)) {
        if (subexpression.op === op) {
          const { of: flattened } = /** @type {{ of: Expression[] }} */ (/** @type unknown */ (subexpression));
          of.push(...flattened);
        } else if (subexpression.op !== identity) {
          of.push(subexpression);
        }
      }

      return of.length === 0 ? { op: identity } : of.length === 1 ? of[0] : { op, of };
    }
    case "oneOfValues":
      return expression.values.length === 1 ? { op: "equals", value: expression.values[0] } : expression;
    case "typeIs":
      return expression.types.length === 0 ? { op: "fail" } : expression;
    case "range": {
      const { exclusiveMin, exclusiveMax, ...range } = expression;
      if (range.min === undefined && range.max === undefined) {
        return { op: "pass" };
      }
      return {
        ...range,
        ...exclusiveMin && range.min !== undefined && { exclusiveMin },
        ...exclusiveMax && range.max !== undefined && { exclusiveMax }
      };
    }
    case "stringLength":
    case "itemCount":
    case "propertyCount": {
      const { min, ...count } = expression;
      if (min === undefined || min === 0) {
        return count.max === undefined ? { op: "pass" } : count;
      }
      return expression;
    }
    default:
      return mapSubexpressions(expression, normalForm);
  }
};
