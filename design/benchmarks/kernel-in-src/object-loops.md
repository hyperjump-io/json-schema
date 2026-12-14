# Object loops

First recorded 2026-10-26.

After [Unique items](unique-items.md), v2 was slowest in
`jsonschema-benchmark` on Helm's `Chart.lock` schema (4.4 times corvus):
only `type: object`, `properties`, `required`, and
`additionalProperties: false`, on about 11,800 objects. Each object was a
call for `typeIs`, one for each `hasProperty`, and one for the property
loop, which called the `false` schema for a name it didn't know.

On that corpus alone (ms for each run):

| | ms |
| --- | --- |
| Before | 1.37 |
| The schema's `hasProperty`s and `typeIs` in the loop, `additionalProperties: false` failing without a call | 0.96 |
| And a property schema that only checks the type checked in the loop | 0.71–0.80 |
| And one lookup for each name, in entries of the same shape | 0.54–0.64 |
| Hand-written, with a lookup table, and with a `switch` | 0.40, 0.31 |
| ata-validator, corvus (`jsonschema-benchmark`) | 0.36, 0.31 |

`instrumented.js` can't merge groups, so its matcher sets a bit for each
required name the instance has, and a `required` group reads its result
from them.

`ab.ts`, B/A against HEAD: FLAG on helm-chart-lock 0.427, omnisharp
0.515, pre-commit-hooks 0.610, the usual corpora 0.93–0.97, the rest
0.76–1.02. With hooks, most of `jsonschema-benchmark`'s schemas were
10–30% faster and the usual corpora the same. `validateJson` is mostly
parsing (0.90–1.04).

- A schema needs two or more property operations to get the loop. With
  one property operation and a `required` or `type`, it was a loop over
  every property instead of a lookup of one name (1.10–1.20).
- A loop with only `properties`, none of them only a type check, has its
  own loop that calls the evaluator it looks up. Reading each name's
  evaluator from its entry made nest-cli 1.03.
