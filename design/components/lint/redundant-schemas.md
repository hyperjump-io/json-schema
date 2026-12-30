# Redundant, covered, and exclusive schemas (`src/lint/redundant-schemas.js`)

These rules compare lowered schemas with the kernel's
[`implies` and `excludes`](../kernel/implies.md).

- **Only the document's own schemas are compared**, like `sameExpression`.
- **Every schema applied through another resource with a dynamic anchor
  is left out** (see
  [The API grows for general needs](../../principles/api-grows-for-general-needs.md)).
- **The message names the other schema** by index ("'anyOf/1'"), because
  it can be far away.
- **Known values next to their type are reported**
  (`anyOf: [{ "enum": ["a", "b"] }, { "type": "string" }]`; see
  [Lint reports what's true](../../principles/lint-reports-whats-true.md)).
  Of 44 findings in the 49 benchmark corpora schemas, 11 were
  that and 32 were mistakes.

## Duplicates (`src/lint/duplicate-schemas.js`)

- **In `allOf` and `anyOf`, the duplicate is one that can be left out.**
  Reporting the later one told the author to remove a schema a reference
  needs. In `oneOf` it's the later one: a value it matches fails either
  way.
- **Only schemas with the same fingerprint are compared**
  (`expressionFingerprint`). Sameness is all or nothing, so one number
  per schema is enough, where implication needs
  [buckets by kind](../kernel/implies.md#ruling-pairs-out). 1,000 schemas
  with a `const` for a required property: 0.1 s, from 2.3 s
  (2026-11-24). Equal fingerprints are still compared.
- **The fingerprint follows applied schemas three deep.** Two schemas
  that apply themselves in different ways can be the same, and are alike
  to any fixed depth, which following until a schema repeats wouldn't be.

## `redundant-schema`

- **It reports copies too, with their own message.** "It's already there"
  is clearer for a copy. They were `duplicate-all-of-any-of-schemas`, so
  most copies were reported twice. Neither check finds everything the
  other does: a copy can annotate, or be of a schema that can't be
  compared, like one with a reference that isn't found.

## `covered-one-of`

- **It's a rule of its own because the schema isn't redundant.** It's why
  valid-looking values are rejected.
- **It reports copies too, with their own message.** They were
  `duplicate-one-of-schemas`, so a copy was reported three times. Neither
  check finds everything the other does: a copy can be of a schema that
  can't be compared, like one with a reference that isn't found.
- **Of two schemas that allow the same values, the later one is
  reported.** It's one mistake.

## `exclusive-one-of`

- **It's in `recommended`, as a warning.** 94% of the `oneOf`s in the
  benchmark corpora are like this. A user who prefers `oneOf` turns it
  off. `lint.test.js` checks `recommended` doesn't take exponential time
  on nested `oneOf`s (see [`implies`](../kernel/implies.md)).
- **The keywords next to the `oneOf` count.** They have to pass too, like a
  `required` that's outside of schemas that each have a `const` for the
  property. The message says so, because a value can still match more than
  one of the schemas. Of 1,609 findings in the benchmark corpora, 4 are
  like that (2026-12-30).
- **A `oneOf` of one schema isn't reported.** `mergeable-schemas` is.

## Rejected

- **A rule for a `oneOf` whose schemas might match the same value.**
  `excludes` not knowing they can't isn't knowing they can.
- **A rule for schemas in `allOf` that exclude each other**, or reporting
  them in `keyword-allows-nothing`. It could only say they have no values
  in common. A rule for each kind of conflict says what conflicts, and
  sees keywords next to the `allOf` and behind `$ref` too:
  `contradictory-types`, `contradictory-limits`, `contradictory-not`,
  `impossible-value`, and `contradictory-required`.

## Open questions and limitations

- **A schema that allows nothing in a way `excludes` doesn't know** (a
  `pattern` nothing matches) is reported by `covered-one-of` if
  another allows everything it could.
- **Schemas the kernel can't tell apart cheaply are all compared**
  ([Ruling pairs out](../kernel/implies.md#ruling-pairs-out)), quadratic
  in their number: objects that require nothing, or schemas each with an
  `anyOf`. On 2026-11-24, 1,000 schemas took each rule about 0.1 s with
  a `const` for a required property. The rules don't share comparisons:
  `anyOf` and `oneOf` are different pairs, and `excludes` is a different
  question.
- **Keywords next to the `allOf` or `anyOf`** aren't compared with its
  schemas (`minimum: 5` next to `allOf: [{ "minimum": 3 }]`). For limits,
  `redundant-limit` compares them, but only reports the keyword next to
  the `allOf`, because a schema that's looser can be used elsewhere.
