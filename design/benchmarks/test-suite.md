# Test suite

First recorded 2026-10-21.

`test-suite.bench.ts` compared implementations over the
JSON-Schema-Test-Suite's test cases for each dialect. Test cases tagged for `format` are left out, and a test case any
implementation gets wrong is left out for all of them. v2 only gets the
two `file:` identifier test cases wrong, which it rejects on purpose.
`format` validation is off.

In draft-07, FLAG took 0.051 ms for v2 and 0.018–0.025 ms for the
fastest, and collecting every error 0.255 ms for v2 and 0.071 ms for
`ajv`. In 2020-12, v2 took 0.24 ms and 0.77 ms.

- The implementations that generate code are 2–4 times faster than v2 at
  FLAG, except `ajv`, which is about the same in draft-07.
- At collecting errors, `ajv` and `@exodus/schemasafe` are 3.3–3.6
  times faster than v2 in draft-07, and in 2020-12 only
  `@exodus/schemasafe` is faster, about 2 times. v2 is 2.1–2.4 times
  faster than the rest. 41% of the 2020-12 suite's instances are invalid.
- Capturing stack traces in errors made collecting errors about 5 times
  slower, so errors don't.
  In 2020-12, errors as plain objects without messages took it from
  1.83 ms to 1.16 ms, and the changes in [Plugins](plugins.md) to about
  0.77 ms (see [Validation API](../components/validation-api/README.md)).
  `benchmark/claude/errors-breakdown.ts` measures each part.
- `validate` is about 15% slower in a process that has also evaluated
  ASTs, because keyword code is shared (see
  [Compile and evaluate](../components/kernel/README.md)).
- With the `format` test cases, format validators take most of the time.
- Measurements drift by several percent between sessions.
