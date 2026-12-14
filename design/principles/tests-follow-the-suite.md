# The suite tests what keywords mean

What a keyword means, as the spec defines it, is tested by
[JSON-Schema-Test-Suite](https://github.com/json-schema-org/JSON-Schema-Test-Suite).
Unit tests test what the suite can't say. The suite is shared with every
other implementation, so a case there is checked against all of them,
and a unit test repeating one only has to be kept in step with it.

- The suite runs for every dialect in
  `src/dialects/*/json-schema-test-suite.test.js` and
  `annotation-test-suite.test.js`, through `test/test-suite.js`. A skipped
  case says why next to it.
- A unit test doesn't repeat a suite case, like "`$ref` replaces the whole
  schema" in draft-04 through draft-07, or draft-04's boolean
  `exclusiveMaximum`.
- Spec behavior the suite lacks is proposed upstream. Until merged, it's
  kept here in the suite's format, run by the same runner, and removed
  once the suite has it. Keywords not in a spec, like v1's `conditional`,
  are tested the same way, in `src/dialects/v1/extension-tests` (see
  [Testing](../components/testing.md)).
- Unit tests are for the library's own behavior: schema problems and
  their places, messages, config like `validateFormats`, output formats,
  lint, and the API. Also for the contract of an internal function whose
  edge cases depend on its implementation, like `multipleOf(divisor)` in
  `src/kernel/fast.test.js`, which tests decimal arithmetic (`0.3` by
  `0.1`, `2 ** 60` by `3`, quotients that overflow), not what `multipleOf`
  means. Such results are partly up to the implementation, so they aren't
  proposed upstream.
- Rejected: testing keyword behavior only through the suite. It leaves
  no place for arithmetic edge cases the suite doesn't and
  shouldn't have.
