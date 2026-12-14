# An `except` that selects every name

First recorded 2026-11-12.

`importmap` (`additionalProperties: { "type": "string" }` alone) was the
one `jsonschema-benchmark` schema where ata-validator's interpreter beat
v2 (0.262 ms against 0.306). Its `eachProperty`'s selector is an `except`
of no names and no patterns, which was still called for each name.
`fast.js` now builds that as a loop that doesn't test the name.

`ab.ts` FLAG, B/A against HEAD, Node 22.22, 37 schemas and the usual
corpora: `draft-04` 0.773, `importmap` 0.818, `package.json` 0.906, seven
others 0.93–0.97, the rest 0.97–1.01. `ui5-manifest` (1.033) builds such
an `eachProperty` and never evaluates it, so that's noise. 18 of the 37
schemas build one, and 8 evaluate it often. `ab-equal.ts` found no
differences, and the test suites caught each of three mistakes made on
purpose.

Rejected: a loop over `Object.keys` with an index, as ata-validator's is,
instead of `for...in`. Every loop in `fast.js` written that way took 1.28
times as long by geometric mean, slower on 30 of the 37 schemas
(`jshintrc` 2.5).
