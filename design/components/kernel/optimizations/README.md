# Optimizations (`src/kernel/optimizations/`)

Each pass is a file, so what the optimizer can do can be seen from the
file structure, like keywords and dialects. What a pass is and the order
they run in are in `optimizations/index.js` and `src/kernel/optimize.js`.

- The kernel's `reads` is recorded when lowering, `optimize` keeps it
  right, and `restore` works it out again rather than trusting it. A
  walk over every expression took 1.7–2 ms on `package.json` each time a
  pass or evaluator asked.
- A pass that rewrites expressions handles only the operations it
  rewrites, and rebuilds the rest with `mapSubexpressions`
  (`src/kernel/kernel.js`), so a new operation only needs
  `subexpressions` and `mapSubexpressions` to know about it.
- Passes run when an evaluator is built, for its mode, so a serialized
  kernel isn't optimized for any one mode.
- Passes only know operations, never keywords, so any keyword that lowers
  to the kernel's operations is optimized like the built-in ones.
  `opaque` is a barrier: nothing is folded inside it, and what it marks
  is unknown.
- Passes aren't part of the API. There's no `addOptimization`.
- A pass over a large kernel isn't free, so it has to save more than it
  costs.

## Passes

In the order they run:

- [`static-dynamic-scope.js`](static-dynamic-scope.md)
- [`static-unevaluated.js`](#static-unevaluatedjs)
- [`fold-passing.js`](#fold-passingjs)
- [`combine.js`](combine.md)
- [`dispatch.js`](dispatch.md)
- [`drop-groups.js`](#drop-groupsjs)

[Optimizations that were tried and aren't used](rejected.md) are kept so
they aren't tried again without a new reason.

## `static-unevaluated.js`

FLAG is about 15% faster on the v1 and
2020-12 suites, where `unevaluated*` was a third of the time. It resolves
55 of the 2020-12 suite's 70 test cases that have them. The rest depend
on the instance. Annotating OpenAPI 3.1 documents took 0.79–0.85 times as
long with it.

It runs after [`static-dynamic-scope`](static-dynamic-scope.md), which
usually leaves an `apply` for a `dynamicApply`, whose marks it can't
know.

A group that reads marks only sees what the groups before it mark. A
custom keyword next to `unevaluatedProperties` can give a schema two
selectors of a kind, and if each counted the other, each would be
covered by the other and both become `pass`.

## `fold-passing.js`

It was worth 10–20% on `package.json`.

## `drop-groups.js`

Without plugins,
the evaluators leave out groups with no effect instead. In FLAG, leaving
out keywords that always pass (`description`, `default`, `title`,
unknown keywords), which are most calls in real schemas, saves 5–15%. What it does is in the
[Optimizer](../../../specs/kernel/optimizer.md) spec.

## Open questions

- **Iterating the kernel's `schemas`** is most of what's left in
  optimizing. It's an object with 4,304 keys on `package.json`, in V8's
  dictionary mode: 0.74 ms for a `for … in` table, and 1.0 ms to check
  whether any group reads marks, paid by each pass and evaluator.
  Rejected: a `Map` for `fold-passing`'s table, which was slower
  (4.4 ms), because the kernel needs an object again afterwards.
