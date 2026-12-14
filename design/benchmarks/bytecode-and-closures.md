# Bytecode and closures

First recorded 2026-10-18.

A prototype (`claude/bytecode.ts`) lowered the IR to either bytecode (one
`Int32Array` run by an interpreter loop) or closures with the same logic,
for plain values in FLAG. Keywords it didn't lower were calls to their own
evaluators, and it didn't support `unevaluated*` or `$dynamicRef`. It was
compared with `Validator.validate` and with the specialization for plain
values, on the test suite and on real corpora (SchemaStore's
`package.json` and `tsconfig.json` schemas with local files, the OpenAPI
3.0 schema with its examples, and the draft-07 and draft-04 meta-schemas
with the suite's schemas). Every variant agreed with v2 on every instance.

- Bytecode and closures are within about 10% of each other, and neither
  wins consistently, so specialize keeps producing closures.
- Closures written for plain values were 1.25–1.8 times faster than the
  specialization (13.4 ms against 17.9 ms on `package.json`).
- `Validator.validate` adds 15–20% on the test suite and 0–9% on real
  schemas.
- Dropping keywords that always pass in FLAG (`description`, `default`,
  `title`, unknown keywords), which are most calls in real schemas, saves
  5–15%.

Profiling found most of the specialization's gap: `enum` compared every
value with `instanceEqual`, `type` looked up a `Set`, and the fastest
schema evaluator checked for an AST on every call. After fixing those, the
specialization went from 1.24–1.84 times the closures' time on the
corpora to 0.95–1.23, and from 1.65 to 1.18 on the v1 suite.

- Iterating an object's properties is most of what's left on
  `package.json` and OpenAPI 3.0. `properties` could look up its own names
  for plain values, but in an AST that's a linear search, which also
  behaves differently for duplicate names. Only a separate evaluator for
  plain values can do both.
- Rejected: a generator for `jsInstance.entries`. It was 10–18% faster
  than `Object.entries` alone but 35–45% slower on `package.json`.
- Results drift between sessions by more than some of these differences,
  so changes are compared by running the old and new code back to back.
