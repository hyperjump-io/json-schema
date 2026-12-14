# Evaluation state

Cross-cutting keywords like `unevaluated*` and `$dynamicRef` don't use
plugins, which would put every evaluation through hook wrappers. Here, evaluators track two kinds of state, each only when an
expression in the kernel reads it:

- **Marks**: the properties or items evaluated at an instance location.
  `property`, `eachProperty`, `item`, `eachItem`, `contains`, and
  `itemSequence` mark them, and an `unevaluated` selector reads them
  (`readsMarks`). A group with an `unevaluated` selector is evaluated
  after the others, so it sees what they marked, instead of a hard-coded
  keyword order. Objects and arrays share one set, because an instance
  can't be both. It's a built-in set rather than a general way for
  keywords to read each other's annotations, which would make every
  reader understand every producer's format.
- **The dynamic scope**: `dynamicApply(anchor, fallback)` applies the
  outermost schema in the dynamic scope with that anchor. 2020-12's
  bookending and 2019-09's `$recursiveAnchor` are decided when lowering,
  so a reference that doesn't use the dynamic scope is a plain `apply`,
  and `dynamicApply` has no dialect rules. A resource's anchors are recorded
  before they're lowered, so a reference lowered meanwhile (`meta/core`'s
  `$dynamicRef` to its own `"meta"`) sees every one.
  [`static-dynamic-scope`](optimizations/static-dynamic-scope.md) usually
  resolves every `dynamicApply`, and then nothing tracks the scope.

Marks follow the rule for annotations: an operation's marks are kept
only if it passes. A subexpression's marks on the same instance are its
parent's. Marks on a property or item are about that child, so they never
reach the parent. Marks are demand-driven: an evaluator gets a set to
mark in, or nothing if nothing reads what it marks.

- A schema with a group that reads marks starts its own set and adds it
  to its caller's if it passes.
- Where an expression's marks are kept only if it passes (the
  expressions of `any` and `one`, a condition of `cases`, a schema an
  `opaque` applies, and a group in `instrumented.js`), it gets no set if
  it can't mark, an empty one if it marks, and a copy of what's marked so
  far only if it reads marks. Copying for every group was 6–9% of
  evaluating OpenAPI 3.1 documents with plugins.
- `not` keeps no marks, but what it applies can read them, so it gets a
  copy, which is thrown away.
- No built-in keyword reads marks anywhere but as a whole group, so
  `src/kernel/marks.test.js` tests kernels a custom keyword could lower
  to, with each evaluator.

Because only passing expressions keep marks, an evaluator can always stop
at a failure. `opaque`'s `context.exhaustive` says when a keyword can't
stop early.

Annotations follow the spec: kept only if the keyword and every schema
they were evaluated through pass, so the language server has its own
annotation implementation. Plugins see every annotation (see
[Plugins](plugins.md)). Annotations are collected in one flat list per
evaluation, which a failing schema cuts back. That was 14–23% faster
than nested lists for each group and schema. The list's length is set
only when it's longer, because setting it is a call into the runtime
(1.03–1.07 times as long otherwise), and neither is touched without
annotating (1.03–1.23 otherwise).
