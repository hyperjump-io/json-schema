# Optimizations

First recorded 2026-10-23.

FLAG `validate` on the test suite and the real-world corpora, before and
after, back to back (mean time per run, the median of 15–30). See
[Optimizations](../components/kernel/optimizations/README.md).

- Static `unevaluated*` is about 15% faster on the v1 and 2020-12 suites
  (0.195–0.208 ms to 0.164–0.173 ms on v1), where `unevaluated*` was a
  third of the time. It resolves 55 of the 70 2020-12 test cases that
  have them. The rest depend on the instance. The real schemas don't use
  `unevaluated*`.
- Inlining `$ref` and `allOf`, with `package.json` and `tsconfig.json`
  changed to 2020-12, made FLAG 2–4% faster, but the first `validate` of
  `package.json` went from 7–8 ms to 13–15 ms, and its keywords from
  10,032 to 13,405. Compiling `package.json` takes 86 ms, and the pass
  took 6.6 ms, most of it copying and iterating the schemas in the IR.
  Copying it with a spread takes 1.6 ms and `Object.keys` 0.5 ms. It
  isn't used.
- A CPU profile of FLAG on the draft-07 corpora: `Object.entries` is 35%
  of the time, `properties` 13%, and `type` 8%.
