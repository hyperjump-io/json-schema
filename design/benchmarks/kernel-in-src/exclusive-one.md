# An exclusive `one` as `any`

2026-11-24. Rejected: a pass after `dispatch`, in `fast`, that made a
`one` whose expressions all exclude each other
([`excludes`](../../components/kernel/implies.md)) an `any`, which stops at
the first that passes.

211 of the 516 `one`s left in the 39 benchmark corpora are exclusive, 197
of them in `cql2`. FLAG with the pass over without, next to A/A, 21 rounds:

| Corpus | A/A | With the pass |
| --- | --- | --- |
| `cql2` | 0.980 | 0.968 |
| `geojson` | 0.961 | 0.958 |
| `ui5-manifest` | 1.041 | 1.034 |
| `package.json` | 1.000 | 1.019 |
| OpenAPI 3.0 | 0.999 | 1.002 |

About 1% on `cql2`, nothing measurable elsewhere. The pass cost 0.40–3.59
ms when an evaluator is built (`package.json`: 3.59 of 18.84 ms for all
passes, changing 2 schemas). `dispatch` already leaves a `one` only the
expressions that can pass the instance's type or tag, usually one, so
there's rarely a second to skip. On `cql2` it would pay for itself after
about 500 validations, on the others never.
