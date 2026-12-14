# Generating code, and building lazily

First recorded 2026-11-20, on Node.js 26.3.1 (in-process) and 26.13.1
(`jsonschema-benchmark`). The code wasn't committed.

## What was tried

- **Generated evaluators.** The optimized kernel as JS source, one
  function per schema, made with `new Function`, for FLAG and for
  plugins, all at once or a schema at a time on first call. What it
  couldn't generate (marks, a dynamic scope, `opaque`, `predicate`,
  `itemSequence`) fell back to the closures.
- **Lazy closures.** Each schema's closures built on its first call,
  through a stub that's written over wherever the schema is held.

Both gave the same results and hook calls as the closures.

## In-process

Warm, generated code took 0.36–0.77 of the closures' time on
`package.json`, `tsconfig.json`, and OpenAPI 3.0, in every mode.
On `jsonschema-benchmark`'s schemas, FLAG was 0.32–0.86, except `cql2`
at 1.27, which wasn't looked into.

The source for `package.json` was 700 kB for FLAG and 2.3 MB with
plugins, though one instance reaches 1–5% of its schemas.

Cold, with a plugin with every hook, in fresh processes, from
`validatorFor` through the 1,000th instance: on `package.json`, 70.2 ms
for the closures, 45.5 lazy, 125.3 generated, and 61.9 generated lazily.

- Generated code was slower through 1,000 instances, even generated
  lazily: V8 optimizes each generated function on its own, while every
  schema's closures share code that's already optimized.
- Lazy closures were warm within noise of the closures once the stubs
  were replaced, and up to 1.17 on FLAG without replacing them.
- Rejected: rebuilding at calls 2, 4, 8, … instead of replacing stubs.
  Each build made its first instances slower, and made new
  `KeywordInfo`s, which plugins can expect to stay the same.

## `jsonschema-benchmark`

57 schemas, geometric means of each one's ratio to the closures, with the
range. First use is `compile` and `cold` together, since building lazily
moves time between them.

| | First use | Warm | With a plugin, first use | With a plugin, warm |
| --- | --- | --- | --- | --- |
| Lazy closures | 1.00 (0.82–1.14) | 1.02 (0.89–1.09) | 1.00 (0.86–1.24) | 1.01 (0.92–1.13) |
| Generated | 1.11 (0.86–1.49) | 0.68 (0.31–1.37) | 1.11 (0.39–1.72) | 0.40 (0.16–1.00) |
| Generated lazily | 1.14 (0.95–1.63) | 0.71 (0.37–1.76) | 1.16 (0.39–2.00) | 0.40 (0.14–1.00) |

- Building is about a tenth of `compile`, and the cold pass reaches most
  of what's reached at all, so lazy building only moved time into it.
- Generated code made the cold pass 1.24–1.27 times as long, which
  generating modules ahead of time wouldn't change.

## Decided

Neither is used. Generated code is faster for many instances, up to 0.16
with a plugin, but slower to start, and `new Function` isn't allowed by a
content security policy that leaves out `unsafe-eval`. Lazy closures are
faster for one instance of a large schema, but not for a corpus, and they
add a stub or a holder to replace for every place a schema is held.
