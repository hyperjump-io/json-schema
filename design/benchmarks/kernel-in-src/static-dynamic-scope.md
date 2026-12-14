# Resolving the dynamic scope

First recorded 2026-10-26.

None of the corpora use dynamic references, so these are made for it: the
2020-12 and 2019-09 meta-schemas, and "strict" dialects extending them
with `$dynamicAnchor: "meta"` (`$recursiveAnchor: true`) and
`unevaluatedProperties: false`, validating the test suite's schemas and
SchemaStore's.

[`static-dynamic-scope`](../../components/kernel/optimizations/static-dynamic-scope.md)
resolved every `dynamicApply` with no copies. `ab.ts`, B/A against HEAD,
and with plugins against the commit that only resolved it without them:

| | FLAG | Hooks that do nothing | Hooks that read locations | BASIC |
| --- | --- | --- | --- | --- |
| 2020-12 meta-schema, test suite schemas | 0.598 | 0.870 | 0.914 | 0.952 |
| 2020-12 meta-schema, SchemaStore | 0.611 | 0.888 | 0.876 | 0.885 |
| 2019-09 meta-schema, SchemaStore | 0.570 | 0.883 | 0.880 | 0.990 |
| strict 2020-12, SchemaStore | 0.627 | 0.909 | 0.895 | 0.926 |
| strict 2019-09, SchemaStore | 0.581 | 0.919 | 0.906 | 0.963 |

- Most of the gain is not tracking the dynamic scope at all: with every
  `dynamicApply` resolved but the scope tracked anyway, FLAG was
  0.915–0.972. Every meta-schema resource defines `"meta"`, so the wrapper
  that updates the anchors can't be left out only for resources without
  anchors.
- Plugins get the same hook calls as before, so it saves less with them.
  Annotating showed no measurable difference.
- The pass takes about 0.12 ms on the meta-schemas' kernels, once per
  evaluator.
- `ab-equal.ts` (12,880 mutants) and `check-src.ts`, including every hook
  call through `Validator` on the suites' `$dynamicRef` tests, found no
  differences. Corpora that don't read the dynamic scope were 0.999–1.009.
