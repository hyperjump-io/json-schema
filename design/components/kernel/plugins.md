# Plugins (`src/kernel/evaluation-plugin.d.ts`)

Plugins only observe evaluation. Nothing built in needs to change it.

- Plugins see keyword groups, never operations. An error is for a
  keyword.
- Hook calls nest, and output formats depend on it, so two groups'
  subschemas are never evaluated interleaved (see
  [Optimizer](../../specs/kernel/optimizer.md)).
- `annotation` is called for annotations that aren't kept too, because
  the language server needs annotations for invalid documents.
- `KeywordInfo`'s `conditions`, and whether a keyword explains its
  failure, which output formats need, are computed once per evaluator,
  which took BASIC in a prototype from 0.69–0.92 times as fast as the code
  before the kernel to 0.75–1.02.
- Whether a keyword explains its failure is `afterKeyword`'s `explained`,
  not a `KeywordInfo` field, because a `cases` or switch whose branches
  differ only knows when it's evaluated: a `oneOf` dispatched to the
  alternative for its tag reports only that alternative's errors, and one
  with a tag none of them has reports its own. Only a group with such a
  branch tracks it. A branch that doesn't explain its failure sets a flag
  when it fails, and the group saves and restores the flag around itself,
  as what's evaluated inside it, like `not` or a condition, does where a
  failure doesn't fail the group. BASIC was no slower, and hooks that do
  nothing were 1–3% slower, mostly from the extra argument. Rejected: a
  three-valued `valid`, which would break every plugin that tests it.
- With any plugin, nothing stops early. Plugins are slower for it: with
  a plugin of no hooks, `jsonschema-benchmark`'s schemas took about 4.2
  times as long warm as without (Node 23.7). Leaving out a schema's
  location and its hook calls altogether (with wrong results) would only
  make it 0.71–0.87 times as long.
- The language server evaluates with plugins, so what the core does for
  them is kept small:
  - Several plugins are combined into one whose states are arrays, so
    the usual case of one plugin doesn't loop or allocate arrays. That
    was about 25% faster than an array of states for every schema and
    keyword evaluation.
  - `EvaluationLocation` is one class for every evaluator. Its
    `instanceLocation` is built when first read: building a JSON Pointer
    for every schema on a child was 13–25% of evaluating with plugins,
    and most plugins only read it for a few hook calls. One that reads
    it in every hook is no slower (−1% to +2%).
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
