# Escape hatches

| Operation | Applies to | Passes when |
| --- | --- | --- |
| `{ op: "predicate", keyword: string, value: Json, types: TypeName[] }` | `types` | the evaluator the keyword's `evaluate` built returns true |
| `{ op: "opaque", keyword: string, value: Json, schemas: Expression[], explainsFailure?: boolean, reads?: EvaluationState[] }` | everything | the evaluator the keyword's `evaluate` built returns true |

The keyword's `evaluate(value, context)` is called once per operation when
an evaluator is built and returns `(instance) => boolean`, so work that
depends only on the value is done once. The context's `op` says which
operation it's for.

- **`predicate`** is a check that isn't a kernel operation. Its context has
  the `InstanceOps` to read the instance with, so an AST node is never
  converted. The kernel does the type check, so the evaluator only gets
  instances of `types`. It applies no schemas and marks nothing, so passes
  can see past it, and lint knows its types but not what it checks.
- **`opaque`** is an applicator that isn't a kernel operation. It applies
  `schemas`, its subexpressions (usually `apply`); `value` is only data, so
  nothing in it is mistaken for a schema. The kernel knows what it applies,
  but nothing else. The context has:
  - the evaluators of `schemas`, in order, each on the same instance or,
    given a segment, on a child
  - `markEvaluated`
  - `annotate`, when annotations can be seen
  - `exhaustive`, when it can't stop early
  - `evaluated()` and `dynamicAnchor(name)`, when it `reads` them

  These read the evaluation in progress, so they only work while the
  evaluator runs. What's applied on the same instance marks for the keyword
  only if it passes, and what the keyword marks is kept only if it passes.
  `schemas` are in normal form, but other passes treat the operation as a
  barrier: nothing is folded inside it, and `static-unevaluated` doesn't
  know what it marks.
