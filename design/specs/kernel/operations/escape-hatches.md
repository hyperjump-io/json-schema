# Escape hatches

| Operation | Applies to | Passes when |
| --- | --- | --- |
| `{ op: "predicate", keyword: string, value: Json, types: TypeName[] }` | `types` | the evaluator the keyword's `evaluate` built returns true |
| `{ op: "opaque", keyword: string, value: Json, schemas: Expression[], explainsFailure?: boolean, reads?: EvaluationState[] }` | everything | the evaluator the keyword's `evaluate` built returns true |

The keyword's `evaluate` (`src/keyword.d.ts`) is called once per
operation, when an evaluator is built.

- **`predicate`** is a check that isn't a kernel operation. Its context has
  the `InstanceOps` to read the instance with, so an AST node is never
  converted. The kernel does the type check, so the evaluator only gets
  instances of `types`. It applies no schemas and marks nothing, so passes
  can see past it, and lint knows its types but not what it checks.
- **`opaque`** is an applicator that isn't a kernel operation. It applies
  `schemas`, its subexpressions (usually `apply`); `value` is only data, so
  nothing in it is mistaken for a schema. The kernel knows what it applies,
  but nothing else. Its context reads the evaluation in progress, so it
  only works while the evaluator runs. What's applied on the same instance marks for the keyword
  only if it passes, and what the keyword marks is kept only if it passes.
  `schemas` are in normal form, but other passes treat the operation as a
  barrier: nothing is folded inside it, and `static-unevaluated` doesn't
  know what it marks.
