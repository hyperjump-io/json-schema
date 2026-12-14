# Item loops

First recorded 2026-10-25.

In `jsonschema-benchmark`, v2 was slowest on GeoJSON (7.7 times corvus):
1.67 million numbers and 817 thousand arrays, whose schemas are only
`eachItem`, `itemCount`, and `typeIs`. `eachItem`'s closure is shared by
every `eachItem`, so V8 can't inline the call to its item schema, and each
call cost about as much as the check it made.

`fast.js` checks the type in the loop when an item schema only checks the
type (`typeof` for `number` and `string`, the type mask otherwise), and
merges a schema's `typeIs` of only `array`, `itemCount`, and `eachItem`
into one evaluator. `ab.ts` FLAG, B/A against HEAD: GeoJSON 0.528,
cspell 0.585, eight others 0.80–0.93, `package.json` 0.964, the rest
0.94–1.02.

- Checking the type in the loop was most of it. `typeof` with a literal
  beat the mask (0.83–0.92 against it).
- An `eachItem` whose item schema isn't only a type check has its own
  loop: through the merged evaluator's it was a second call for each array
  (1.01–1.02).
- Open: GeoJSON is still about 3.5 times a hand-written validator, from
  one call for each array through the item schema's evaluator and the
  merged evaluator's call to its loop.
