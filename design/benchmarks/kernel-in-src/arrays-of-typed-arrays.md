# Arrays of typed arrays

First recorded 2026-11-10.

After [Item loops](item-loops.md), GeoJSON was still v2's slowest corpus in
`jsonschema-benchmark` against the other JavaScript implementations:
13.5 ms, against corvus-ts at 3.8 and jsu-js at 4.2. Its 817 thousand
positions, arrays of two or more numbers, were each a call to the merged
array evaluator and its loop over the numbers.

`fast.js` checks, in the loop over the items, an item schema that only
checks that the item is an array of a size with items of a type (`typeof`
for `number`, the type mask otherwise). An `eachItem` on its own uses the
same loop for it.

`ab.ts` FLAG, B/A against HEAD, Node 22.22, `jsonschema-benchmark`'s 36
schemas and the usual corpora: GeoJSON 0.513 (16.2 to 8.3 ms; 13.5–15.0 to
6.8–7.0 in `jsonschema-benchmark`'s container), the rest 0.97–1.04, which
A/A runs put within the harness's noise. Only GeoJSON, `cql2`, and
`cspell` have an item schema of this shape. `ab-equal.ts` found no
differences.

What's left on GeoJSON is a call for each ring and polygon through the
merged evaluator, and the property loop and tag dispatch on each object.

## On ASTs

`instrumented.js` does the same without plugins or annotating, in a
schema evaluated as an `all` of its groups' expressions and in an
`eachItem` of its own. An item that can't be parsed passes, as it does a
schema. Checking only an item's type in the loop was slower on ASTs
([Evaluating ASTs](evaluating-asts.md)), but this saves two evaluations
for each item instead of one call.

`ab.ts` on ASTs (`node`): GeoJSON 0.618–0.642 (82.2 to 50.7 ms), the rest
0.97–1.03 (A/A 0.989–1.013). On JSON text, parsing is most of the time and
A/A was 0.77–1.17, so it says nothing. `ab-equal.ts` found no differences.
