# The suite tests what keywords mean

What a keyword means, as the spec defines it, is tested by
[JSON-Schema-Test-Suite](https://github.com/json-schema-org/JSON-Schema-Test-Suite).
Unit tests test what the suite can't say. The suite is shared with every
other implementation, so a case there is checked against all of them,
and a unit test repeating one only has to be kept in step with it.

- A unit test doesn't repeat a suite case. A skipped suite case says why
  next to it.
- Spec behavior the suite lacks is proposed upstream. Until merged, it's
  kept here in the suite's format, run by the same runner, and removed
  once the suite has it. Keywords not in a spec, like v1's `conditional`,
  are tested the same way, in `src/dialects/v1/extension-tests` (see
  [Testing](../components/testing.md)).
- Unit tests are for the library's own behavior: schema problems and
  their places, messages, config, output formats, lint, and the API. Also
  for the contract of an internal function whose edge cases depend on its
  implementation, like `multipleOf(divisor)`'s decimal arithmetic, not
  what `multipleOf` means. Such results are partly up to the
  implementation, so they aren't proposed upstream.
- Rejected: testing keyword behavior only through the suite. It leaves
  no place for arithmetic edge cases the suite doesn't and
  shouldn't have.
