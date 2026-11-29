/**
 * @import { Expression, Handle, KernelSchema } from "./kernel.d.ts"
 */

/**
 * The schemas an expression applies to the instance it's evaluated on,
 * which is the instance their own expressions are evaluated on. A schema
 * that's applied to a property, an item, or a name is evaluated on another
 * instance, so it isn't one.
 *
 * Without `sometimes`, it's only the ones applied whenever the expression
 * is evaluated, whatever the instance is: everything `all`, `one`, and
 * `not` apply, the first of an `any`, and the first condition of `cases`,
 * which are evaluated before anything can stop them. With it, it's every
 * one that could be: the rest of an `any`, the other conditions and the
 * branches of `cases`, and the branches of a switch.
 *
 * What `dynamicApply` and `opaque` apply isn't known, so they have none.
 *
 * @type (expression: Expression, sometimes: boolean) => Handle[]
 */
export const appliedInPlace = (expression, sometimes) => {
  switch (expression.op) {
    case "apply":
      return [expression.schema];
    case "all":
    case "one":
      return expression.of.flatMap((of) => appliedInPlace(of, sometimes));
    case "inline":
      return expression.keywords.flatMap((group) => appliedInPlace(group.expression, sometimes));
    case "not":
      return appliedInPlace(expression.of, sometimes);
    case "any":
      return (sometimes ? expression.of : expression.of.slice(0, 1)).flatMap((of) => appliedInPlace(of, sometimes));
    case "cases": {
      if (!sometimes) {
        return expression.cases.length === 0 ? [] : appliedInPlace(expression.cases[0][0], false);
      }

      /** @type Handle[] */
      const applied = [];
      for (const [condition, then] of expression.cases) {
        applied.push(...appliedInPlace(condition, true));
        if (then !== null) {
          applied.push(...appliedInPlace(then, true));
        }
      }
      if (expression.otherwise !== null) {
        applied.push(...appliedInPlace(expression.otherwise, true));
      }
      return applied;
    }
    case "typeSwitch":
      return sometimes
        ? [...Object.values(expression.cases), expression.otherwise].flatMap((branch) => appliedInPlace(branch, true))
        : [];
    case "propertySwitch":
      return sometimes
        ? [...expression.cases.map(([, then]) => then), expression.other, expression.absent, expression.unparsed].flatMap((branch) => appliedInPlace(branch, true))
        : [];
    case "keySwitch":
      return sometimes
        ? [...expression.cases.map(([, then]) => then), expression.none, expression.unparsed].flatMap((branch) => appliedInPlace(branch, true))
        : [];
    default:
      return [];
  }
};

/**
 * Schemas that apply each other to the same instance whenever they're
 * evaluated, back to the first, so evaluating any of them never ends:
 * `{ "$ref": "#" }`, or two definitions that are each a reference to the
 * other. It's the schemas in the order they're applied, ending with the
 * first again, or undefined if there are none.
 *
 * `applied` is the schemas a schema applies that way, like
 * {@link appliedInPlace} without `sometimes` for each of its groups.
 *
 * It doesn't call itself for each schema, so a long chain of references
 * doesn't overflow the stack.
 *
 * @type (handles: Iterable<Handle>, applied: (handle: Handle) => Handle[]) => Handle[] | undefined
 */
export const selfApplication = (handles, applied) => {
  /** @type Set<Handle> */
  const done = new Set();

  for (const start of handles) {
    if (done.has(start)) {
      continue;
    }

    // The schemas being followed, each with the ones it applies that are
    // left to follow
    /** @type [handle: Handle, rest: Handle[]][] */
    const path = [[start, [...applied(start)]]];
    /** @type Set<Handle> */
    const onPath = new Set([start]);
    while (path.length > 0) {
      const [handle, rest] = /** @type [Handle, Handle[]] */ (path.at(-1));
      const next = rest.pop();
      if (next === undefined) {
        path.pop();
        onPath.delete(handle);
        done.add(handle);
      } else if (onPath.has(next)) {
        const chain = path.map(([each]) => each);
        return [...chain.slice(chain.indexOf(next)), next];
      } else if (!done.has(next)) {
        path.push([next, [...applied(next)]]);
        onPath.add(next);
      }
    }
  }
};

/**
 * {@link selfApplication} for a kernel's schemas
 *
 * @type (schemas: Record<Handle, KernelSchema>) => Handle[] | undefined
 */
export const kernelSelfApplication = (schemas) => selfApplication(Object.keys(schemas), (handle) => {
  const schema = schemas[handle];
  return schema === undefined || typeof schema === "boolean"
    ? []
    : schema.keywords.flatMap(({ expression }) => appliedInPlace(expression, false));
});

/**
 * The schemas from one schema, through the ones each applies, back to it,
 * ending with it again, or undefined if nothing leads back. Unlike
 * {@link selfApplication}, it's about one schema, so it finds its own
 * way back even if something it applies goes around without it.
 *
 * @type (start: Handle, applied: (handle: Handle) => Handle[]) => Handle[] | undefined
 */
export const leadsBackTo = (start, applied) => {
  /** @type Set<Handle> */
  const seen = new Set();
  /** @type [handle: Handle, rest: Handle[]][] */
  const path = [[start, [...applied(start)]]];
  while (path.length > 0) {
    const [, rest] = /** @type [Handle, Handle[]] */ (path.at(-1));
    const next = rest.pop();
    if (next === undefined) {
      path.pop();
    } else if (next === start) {
      return [...path.map(([each]) => each), start];
    } else if (!seen.has(next)) {
      seen.add(next);
      path.push([next, [...applied(next)]]);
    }
  }
};
