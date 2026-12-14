# Inlining and combining

First recorded 2026-10-28.

[`combine`](../../components/kernel/optimizations/combine.md) inlines the
schemas a schema applies on the same instance and combines operations of
the same kind. Corpora: the three real ones, the draft-07 ones as 2020-12
(where `$ref` has siblings), and the 2019-09 and 2020-12 meta-schemas
validating every schema in those. On the meta-schemas, 45% of the schemas
evaluated had something to combine, nearly all a repeated `typeIs`; on the
real corpora 1.4–3.6%.

`ab.ts`, FLAG, B/A against HEAD:

| | B/A |
| --- | --- |
| SchemaStore `package.json` | 0.989 |
| SchemaStore `package.json` (2020-12) | 0.995 |
| SchemaStore `tsconfig.json` | 0.765 |
| SchemaStore `tsconfig.json` (2020-12) | 0.758 |
| OpenAPI 3.0 | 0.942 |
| 2019-09 meta-schema | 0.333 |
| 2020-12 meta-schema | 0.297 |

- Inlining and removing identical operations without combining the rest
  gained nothing (1.003–1.017 of the whole pass).
- The pass is about 4 ms of `optimize` on `package.json`, and `dispatch`
  after it about 1 ms more. The first `validate` in a fresh process went
  from 193 to 205 ms on `package.json` and 56 to 60 ms on `tsconfig.json`.
- `annotate` is left out: with inlined annotations evaluated, the 2020-12
  corpora were 1.082 and 1.221.

## With plugins

Inlining with plugins and annotations, as `inline`s of the applied
schemas' groups, B/A against inlining only in `fast`: the meta-schemas
0.81–0.98 with hooks, BASIC, or annotating, the 2020-12 SchemaStore
corpora 0.91–0.99, the rest 0.97–1.02.

- Schemas with two or more groups that are only property operations
  aren't inlined: the instrumented evaluator merges a schema's property
  loops, and inlined groups each had their own (`package.json` as
  2020-12 1.034–1.046 with hooks).
- `optimize` for plugins on `package.json` went from about 12 to 18 ms.
