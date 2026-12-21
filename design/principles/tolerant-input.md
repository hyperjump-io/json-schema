# Be tolerant of bad input

When bad input can be recovered from, the resolver accepts it, the same
way in every dialect, and the linter reports it. Refusing a schema that
can be understood helps no one.

- A spec MUST that the implementation recovers from is lint, at `error` in
  `recommended`, not validity (see
  [Validity and lint](../components/lint/validity.md)). Before making a
  MUST a keyword check or resolver error, ask whether the implementation
  already recovers.
- What makes a schema unusable is validity, and it's always checked.
- What the resolver accepts and what stays an error is in
  [Schema validation](../components/schema-validation.md).
