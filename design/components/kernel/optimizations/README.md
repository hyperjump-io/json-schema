# Optimizations (`src/kernel/optimizations/`)

Each optimization pass is a file in `src/kernel/optimizations/`, so what
the optimizer can do can be seen from the file structure, like keywords
and dialects. `optimizations/index.js` lists them, and
`src/kernel/optimize.js` runs them.

- A pass is an `Optimization`: `{ optimize(kernel, mode) }`. The mode is
  what the evaluation can observe: `fast` (only the result and marks),
  `plugins`, and `annotations` (annotating, or a plugin with an
  `annotation` hook). A pass returns the schemas it replaces, by handle
  (`null` removes one), and doesn't change the kernel it's given, which
  the `Validator` keeps for its other evaluators and `serialize`. A
  kernel no pass changes isn't copied. `optimize` puts what they return
  in one copy, which saved 0.15–0.3 ms on `tsconfig.json` and OpenAPI
  3.0.
- The kernel's `reads` lists the schemas with a group that reads marks
  (`evaluated`) or the dynamic scope (`dynamicScope`). Lowering records
  it, `optimize` keeps it right, and `restore` works it out again rather
  than trusting it. A walk over every expression took 1.7–2 ms on
  `package.json` each time a pass or evaluator asked.
- A pass that rewrites expressions handles only the operations it
  rewrites, and rebuilds the rest with `mapSubexpressions`
  (`src/kernel/kernel.js`), so a new operation only needs
  `subexpressions` and `mapSubexpressions` to know about it.
- Passes run when an evaluator is built, for its mode, so a serialized
  kernel isn't optimized for any one mode.
- Passes run in the order `index.js` lists them, because one can leave
  work for another. Unlike keywords, they aren't independent.
- Passes only know operations, never keywords, so any keyword that lowers
  to the kernel's operations is optimized like the built-in ones.
  `opaque` is a barrier: nothing is folded inside it, and what it marks
  is unknown.
- With plugins, what plugins see can depend on the optimizations, but
  it's never wrong ([Optimizer](../../../specs/kernel/optimizer.md)).
- Passes aren't part of the API. There's no `addOptimization`.
- A pass over a large kernel isn't free. Copying or iterating the 4,304
  schemas of SchemaStore's `package.json` schema takes 0.5–1.6 ms
  (V8's dictionary mode), so a pass only returns what it changes, and has
  to save more than it costs.

## Passes

In the order they run:

- [`static-dynamic-scope.js`](static-dynamic-scope.md)
- [`static-unevaluated.js`](static-unevaluated.md)
- [`fold-passing.js`](fold-passing.md)
- [`combine.js`](combine.md)
- [`dispatch.js`](dispatch.md)
- [`drop-groups.js`](drop-groups.md)

[Optimizations that were tried and aren't used](rejected.md) are kept so
they aren't tried again without a new reason.

## Open questions

- **Iterating the kernel's `schemas`** is most of what's left in
  optimizing. It's an object with 4,304 keys on `package.json`, in V8's
  dictionary mode: 0.74 ms for a `for … in` table, and 1.0 ms to check
  whether any group reads marks, paid by each pass and evaluator.
  Rejected: a `Map` for `fold-passing`'s table, which was slower
  (4.4 ms), because the kernel needs an object again afterwards.
