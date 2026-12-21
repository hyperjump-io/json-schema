# `combine.js`

What it does is in its JSDoc. With plugins, an `inline` leaves out the
inlined schema's own schema hooks, which the
[optimizer](../../../specs/kernel/optimizer.md) allows. It runs before
`dispatch`, which then sees one schema's types and tags where they were
spread over the schemas it applied.

FLAG `validate` is 3–3.4× faster on the 2019-09 and 2020-12
meta-schemas, 24% on `tsconfig.json`, and 1–6% on the other corpora,
almost all from inlining and identical operations. With plugins, it's up
to 11–19% faster on the 2020-12 meta-schema, and within 2% on the other
corpora.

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
