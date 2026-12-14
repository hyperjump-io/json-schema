# `combine.js`

A schema's keyword groups are a conjunction. Each schema they `apply` on
the same instance is inlined into it, transitively. How depends on what
the mode can see.

- **In `fast`**, the groups become one. Operations of the same kind are
  intersected (types, limits), identical ones merged, and `annotate`
  left out.
- **With plugins or annotations**, every group keeps its hooks and
  result. An `apply` becomes an `inline` of the applied schema's groups,
  nested in the group that applied them, without the inlined schema's
  own schema hooks, which the
  [optimizer](../../../specs/kernel/optimizer.md) allows. The groups are
  the source map. Groups nothing in the mode can see are left out.
- **What's inlined.** A schema that reads marks or the dynamic scope
  isn't inlined, and one that reads marks isn't rewritten, because what
  it reads is ordered against its own groups. If anything reads the
  dynamic scope, a schema is only inlined into one in the same resource.
  A schema that applies itself keeps the `apply` where it gets back to
  itself. With plugins, a `false` schema isn't inlined, because its error
  is the schema's own, and neither is a schema with two or more groups of
  only property operations, because inlined groups don't share the
  instrumented evaluator's property loop.
- **Each schema's conjunction is worked out once**, so inlining is
  linear in the kernel, not in the paths through it.
- **Identical operations** are compared only without subexpressions
  (`apply`s by schema), so subtrees aren't serialized.
- **It runs before `dispatch`**, which then sees one schema's types and
  tags where they were spread over the schemas it applied.

FLAG `validate` is 3–3.4× faster on the 2019-09 and 2020-12
meta-schemas, 24% on `tsconfig.json`, and 1–6% on the other corpora,
almost all from inlining and identical operations. With plugins, it's up
to 11–19% faster on the 2020-12 meta-schema, and within 2% on the other
corpora
([Inlining and combining](../../../benchmarks/kernel-in-src/combine.md)).

## Rejected

- **Inlining without leaving out `annotate`.** Inlined annotations were
  evaluated, and type-only schemas stopped looking like one: the 2020-12
  corpora were 8–22% slower.
- **Working out what to inline for each schema on its own**, from each
  schema that inlines it: 9 ms on `package.json`.
- **Combining operations across groups with plugins.** Each group still
  needs its own hooks and result, so it would save one type lookup next
  to two hook calls per group, and without hooks it was worth at most 2%.
- **Inlining schemas with a merged property loop, with plugins.** Each
  inlined group looped over the properties on its own: `package.json` as
  2020-12 was 3.4% slower with hooks.

## Open questions and limitations

- **Whether it should depend on an optimization level.** It costs the
  first `validate` 6–7% on real schemas, and pays for itself in about 150
  validations of `package.json`. A setting could leave it out for a
  schema that's validated once. With plugins, it adds about 6 ms to
  optimizing `package.json`, counting what it adds to later passes.
- **`equals` and `oneOfValues`** aren't combined, because intersecting
  them needs the kernel's equality (`1` is `1.0`). Only identical ones
  are one.
- **Annotating `package.json`** is 2% slower, the only corpus that is.
