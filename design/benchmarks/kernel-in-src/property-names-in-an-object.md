# Property names in an object instead of a `Map`

First recorded 2026-10-24.

After the [evaluator and pass speedups](evaluator-and-pass-speedups.md),
the property loops were still a third of FLAG on `package.json` and
`tsconfig.json`. Names are looked up in an object without a prototype
instead of a `Map` (`ab.ts`, B/A):

| | `package.json` | `tsconfig.json` | OpenAPI 3.0 |
| --- | --- | --- | --- |
| FLAG | 0.906 | 0.780 | 0.968 |
| Every hook | 0.971 | 0.915 | 0.987 |
| Annotating | 0.996 | 0.958 | 1.002 |

Probably because `for … in` gives names V8 has already internalized, which
are cheaper to look up than `Map.get`. That wasn't checked.
