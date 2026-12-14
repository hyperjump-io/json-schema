# Index loops instead of iterators

First recorded 2026-11-16.

pact found hand-written iterators about 2.2 times as fast as generators,
and a `for` loop faster than both. `eachItem`, `contains`, `itemSequence`,
and `eachPropertyName` in the instrumented evaluator iterated with
`for...of`, each call site seeing the iterators of both `InstanceOps`.
`astInstance.keys` returns an array now, like `entries`, and the loops read
by index. `InstanceOps` still says they return an `Iterable`, so a keyword
doesn't depend on it.

`ab.ts`, B/A against HEAD, Node 26.3.1: with `hooks`, `geojson` 0.845
(A/A 0.991), `cspell` 0.895, `helm-chart-lock` 0.954, others 0.94–1.01.
`flag`, `basic`, and `node` were within A/A's position bias. With hooks,
every item goes through the general `eachItem` loop, and `geojson` and
`cspell` are mostly arrays. `annotate` varied too much to say anything.
`ab-equal.ts` found no differences.
