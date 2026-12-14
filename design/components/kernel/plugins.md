# Plugins (`src/kernel/evaluation-plugin.d.ts`)

Plugins only observe evaluation. Nothing built in needs to change it.
They're passed per call (`ValidationOptions.plugins`) and are usually
stateful objects the caller reads results from afterwards.

- There's no shared context object. Each `before` hook returns the
  plugin's state, which the core gives to the matching `after` hook and
  to what's evaluated inside it. The core keeps the stack. That's enough
  to build nested results like DETAILED.
- Plugins see keyword groups, never operations. An error is for a
  keyword.
- Hook calls nest: everything between a group's `beforeKeyword` and
  `afterKeyword` is that group's. Output formats depend on it, so two
  groups' subschemas are never evaluated interleaved. Across a schema's
  groups, only matching properties is merged: one pass finds which
  groups each property is for, and each group evaluates its matches
  between its own hooks.
- `annotation` is called with the keyword's state, before
  `afterKeyword`, for every annotation, even ones that aren't kept,
  because the language server needs annotations for invalid documents. A
  plugin can apply the spec's rule from what `afterKeyword` and
  `afterSchema` say passed.
- A hook's `SchemaInfo` or `KeywordInfo` is created once per evaluator,
  so passing it doesn't allocate. `KeywordInfo`'s `explainsFailure` and
  `conditions`, which output formats need, are computed once, which took
  BASIC in a prototype from 0.69–0.92 times as fast as the code before
  the kernel to 0.75–1.02.
- With any plugin, the instance is evaluated once and nothing stops
  early, so a plugin never sees an instance twice (coverage counts) and
  sees every keyword that applies. Plugins are slower for it: with a
  plugin of no hooks, `jsonschema-benchmark`'s schemas took about 4.2
  times as long warm as without (Node 23.7). Leaving out a schema's
  location and its hook calls altogether (with wrong results) would only
  make it 0.71–0.87 times as long.
- With optimizations, each hook call is one the unoptimized evaluation
  makes too, in the same order.
- The language server evaluates with plugins, so what the core does for
  them is kept small:
  - Several plugins are combined into one whose states are arrays, so
    the usual case of one plugin doesn't loop or allocate arrays. That
    was about 25% faster than an array of states for every schema and
    keyword evaluation.
  - Everything evaluated on the same instance shares one immutable
    `EvaluationLocation`, one class for every evaluator, so a plugin can
    keep it. Its `instanceLocation` is built when first read: building a
    JSON Pointer for every schema on a child was 13–25% of evaluating
    with plugins, and most plugins only read it for a few hook calls. One
    that reads it in every hook is no slower (−1% to +2%).
  - An AST's instance locations are built like a JS value's. Taking them
    from the node's parse location wasn't faster with plugins that don't
    read it, and was up to 10% slower with ones that do.
  - Rejected: making expensive parts lazy in ways plugins have to know
    about, because plugins need to be easy to write. A location only
    valid during the hook, with pointers built when read, was about as
    fast for most plugins, harder to write, and didn't help BASIC, which
    reads locations for every failing keyword. Recording a trace of
    integers in an `Int32Array` instead of calling hooks was slower than
    hooks that do nothing, before anything read the trace.

There's no keyword location that follows references (the output spec's
`keywordLocation`), only the absolute keyword location. It cost every
evaluation with plugins a string for every keyword, and a step from each
keyword to its subschemas in the compiled schema, for something rarely
useful. Dropping it made plugins 9–23% faster on real documents. A
plugin can build it from `beforeSchema` and `afterSchema`.
