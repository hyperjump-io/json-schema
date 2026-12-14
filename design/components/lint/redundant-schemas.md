# Redundant, covered, and exclusive schemas (`src/lint/redundant-schemas.js`)

These rules compare lowered schemas with the kernel's
[`implies` and `excludes`](../kernel/implies.md).

- **Only the document's own schemas are compared**, like `sameExpression`.
- **Rejected: leaving out only schemas that read the dynamic scope**,
  instead of every schema applied through another resource with a dynamic
  anchor: more exact, but needs what each reads followed through
  everything it applies, for a rare case.
- **The message names the other schema** by index ("'anyOf/1'"), because
  it can be far away.
- **Known values next to their type are reported**
  (`anyOf: [{ "enum": ["a", "b"] }, { "type": "string" }]`). It's often
  on purpose, so editors suggest the values, but the report is true, and
  [configuration comments](configuration-comments.md) turn it off where
  it's meant. Of 44 findings in the 49 benchmark corpora schemas, 11 were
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

## `covered-one-of-schemas`

It's a rule of its own because the schema isn't redundant. It's why
valid-looking values are rejected.

## `exclusive-one-of-schemas`

- **It's in `recommended`, as a warning.** 94% of the `oneOf`s in the
  benchmark corpora are like this. A user who prefers `oneOf` turns it
  off. `lint.test.js` checks `recommended` doesn't take exponential time
  on nested `oneOf`s (see [`implies`](../kernel/implies.md)).
- **A `oneOf` of one schema isn't reported.** `mergeable-schemas` is.

## Rejected

- **Not reporting a schema that's only `const` or `enum` values.** It
  would miss `{ "const": 3 }` next to `{ "minimum": 0 }`, and a rule
  doesn't leave out what's true because it's sometimes meant.
- **Merging `redundant-all-of-any-of-schemas` with
  `duplicate-all-of-any-of-schemas`.** That rule also reports schemas
  that annotate the same, and "it's already there" is clearer for a copy.
- **A rule for a `oneOf` whose schemas might match the same value.**
  `excludes` not knowing they can't isn't knowing they can.
- **A rule for schemas in `allOf` that exclude each other.** The
  benchmark corpora have none, and the rules for limits, values, and
  required properties cover one schema.

## Open questions and limitations

- **A schema that allows nothing in a way `excludes` doesn't know** (a
  `pattern` nothing matches) is reported by `covered-one-of-schemas` if
  another allows everything it could.
- **Schemas the kernel can't tell apart cheaply are all compared**
  ([Ruling pairs out](../kernel/implies.md#ruling-pairs-out)), quadratic
  in their number: objects that require nothing, or schemas each with an
  `anyOf`. On 2026-11-24, 1,000 schemas took each rule about 0.1 s with
  a `const` for a required property. The rules don't share comparisons:
  `anyOf` and `oneOf` are different pairs, and `excludes` is a different
  question.
- **Keywords next to the `allOf` or `anyOf`** aren't compared with its
  schemas (`minimum: 5` next to `allOf: [{ "minimum": 3 }]`).
