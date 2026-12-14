# The root without a wrapper

First recorded 2026-10-28.

`fast.js` wrapped its root evaluator in a function that saved and restored
the dynamic scope, so an evaluation started inside another doesn't lose
the outer one's. Only a kernel that reads the dynamic scope sets it, so
for any other kernel the evaluator is the root, called without marks.

On yamllint, whose kernel is one `property` operation, the wrapper was
about a fifth of the time (0.015 to 0.012 ms). On all 36 schemas, the
geometric mean was 0.985 times, and results are the same.

- yamllint is still about 4.7 times corvus-ts in `jsonschema-benchmark`,
  mostly because V8 hasn't finished optimizing by the 101st run, the one
  timed (0.024–0.027 ms, and 0.014 from about the 500th). corvus-ts's
  harness runs it 1,000 times.
- Rejected: checking an item against two types with a `typeof` for each,
  in place of `typeIndex` and a mask. Slower on semantic-release (0.097 to
  0.11 ms).
