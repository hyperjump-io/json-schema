# Lint reports what's true

A rule reports everything it finds that's true, even when it's sometimes
meant, and even what another rule reports too. Configuration turns a
report off where it's meant; a rule doesn't guess.

- Known values next to their type are reported, though editors use them
  to suggest values, and a schema that's only `const` or `enum` values is
  compared like any other, or `{ "const": 3 }` next to `{ "minimum": 0 }`
  would be missed (see
  [Redundant schemas](../components/lint/redundant-schemas.md)).
- A rule doesn't leave its findings to another, because turning that one
  off would hide them (see [Rules](../components/lint/rules.md)).
