# Plugin loops and schemas of one group

First recorded 2026-11-16.

`jsonschema-benchmark`'s `hyperjump-v2-instrumented` validates with a
plugin of no hooks, so every evaluation uses `instrumented.js`. Its warm
time was 6.9 times `hyperjump-v2`'s. Most of that is what plugins need:
every schema and group evaluated with its own hooks, nothing stopping
early, and none of `fast.js`'s item and type checks in its loops. What
could go:

- A plain object's properties are read with `for...in`, value first
  ([Reading a property's value first](property-values-first.md)), instead
  of `ops.entries`, which makes an array for each object. ASTs keep their
  loops. Calling a function for each property so one body serves both made
  `node` up to 16% slower, so the bodies are written out for each.
- A schema of one group that doesn't read marks or the dynamic scope gets
  an evaluator without the loop over groups or a set for the schema's
  marks. The group's marks are the schema's.

`ab.ts`, B/A against HEAD, Node 26.3.1 (A/A 0.96–1.03): `hooks`
0.83–1.00, `nodeHooks` 0.89–1.06, `node` 0.95–1.03, `annotate`
0.81–1.05.

On the benchmark's Node 23.7.0, `hyperjump-v2-instrumented` warm times
were 0.603 of before by geometric mean (cold 0.908), and 4.2 times
`hyperjump-v2`'s. The schemas that changed most are ones Node 23 handled
badly in property loops. `ab-equal.ts` found no differences.

Removing a schema's `Location`, or its hook calls, from a copy of `src/`
(as bounds, with wrong results) gained 0.71–0.87 together after these
changes.
