# One-case conditionals

First recorded 2026-11-10.

`ui5` in `jsonschema-benchmark` is a draft-07 decision tree of 39 nested
`if`/`else`, so every `cases` has one case. A profile had 16–18% of the
time in `cases`'s own evaluator: a loop over one case, destructuring it,
and a set for the condition's marks when nothing reads them. `fast.js` now
evaluates a `cases` of one case without the loop, and without the set when
nothing reads marks. `if`, the dependency keywords (`whenProperty`), and
v1's `conditional` of one condition lower to it.

`ab.ts` FLAG, B/A against HEAD, Node 22.22: `draft-04` 0.825 (its
`dependencies` lower to one-case `cases` on every subschema), `ui5` 0.949,
the rest 0.96–1.02, which is the range of corpora with no conditionals.
`ab-equal.ts` found no differences, and the test suites caught each of six
mistakes made on purpose.
