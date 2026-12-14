# Registry values

First recorded 2026-11-10, on Node.js 22.22.1, when a schema added to a
registry as a value started being resolved from `JSON.parse` and `fromJs`
instead of browser's parser (see
[Registries](../components/registries/README.md)).

Building the tree from a value's `JSON.stringify` text, warm, took
0.30–1.73 ms with `JSON.parse` and `fromJs` against 1.67–8.02 ms with
`fromJson` (46–393 KB), and the first call 0.6–3.9 ms against
5.8–11.9 ms.

In the `jsonschema-benchmark` harness, the geometric mean of 36 schemas'
compile time went from 20.35 ms to 15.50, most on the largest
(`ui5-manifest` 121.9 to 92.5). Validating didn't change. Every compiled
schema was the same as before.
