/**
 * What to throw for what an evaluation threw. When the call stack runs
 * out, it's an error that says why that happens: a schema that's compiled
 * can still apply itself to the same value, where only some values lead to
 * it or through a dynamic reference, and a value can be nested deeper than
 * the stack. Anything else is thrown as it is.
 *
 * It's used where an evaluation is in a `try` already. `fast`'s evaluator
 * without a dynamic scope isn't, and a `try` there made FLAG take
 * 1.01–1.02 times as long on the benchmark corpora, so it throws the
 * `RangeError` as it is.
 *
 * @type (error: unknown) => unknown
 */
export const tooDeep = (error) => {
  if (!(error instanceof RangeError)) {
    return error;
  }

  return Error("Evaluating ran out of call stack. Either a schema applies itself to the same value without end, or the value is nested too deeply.", {
    cause: Object.assign(error, { code: "ERR_EVALUATION_TOO_DEEP" })
  });
};
