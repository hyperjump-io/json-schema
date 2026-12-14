# Redundant, covered, and exclusive schemas (`src/lint/redundant-schemas.js`)

`redundant-all-of-any-of-schemas` reports a schema in `anyOf` that allows
nothing another doesn't, and one in `allOf` that allows everything another
does, comparing lowered schemas with the kernel's
[`implies`](../kernel/implies.md).

- **Only what's sure is reported.** `implies` doesn't know every
  implication (like a stricter `pattern`).
- **The schema has to do nothing but pass or fail:** no annotations, and
  no marks if its group reads marks or is open, as in
  [`keyword-without-effect`](effect.md). The other schema stays, so its
  effects don't matter.
- **A schema something could refer to isn't reported**, nor one
  containing one (`referableSchemas`): the target of a static reference
  in the document or one it reaches, or a schema with an `$id`, anchor,
  or dynamic anchor, which another document could refer to. Removing it
  would break the reference.
- **A schema that applies the keyword's schema in place isn't the
  reason.** In `anyOf: [{ "$ref": "#" }, { "type": "string" }]`, a string
  passes the reference only because of the second schema, so leaving that
  one out is wrong (`appliesInPlace`). Applying it to a property or item
  is fine: that's a smaller value.
- **Of two schemas that allow the same, the later is reported**, unless
  only it has another effect. `duplicate-all-of-any-of-schemas` reports
  identical ones too ([Rules](rules.md)), including ones that annotate
  the same.
- **Only the document's own schemas are compared**, like `sameExpression`.
- **A schema with a keyword that wasn't lowered isn't known**
  (`isWhollyLowered`) to `implies` or `sameExpression`. Compared by its
  other keywords, it looked like a duplicate of one without the keyword.
- **A schema applied through a resource with a dynamic anchor isn't
  known**, unless it's the keyword's own resource. `implies` assumes an
  applied schema has the same result everywhere, which fails for one that
  reads the dynamic scope through resources with different anchors. Only
  another resource with a dynamic anchor can change a keyword's scope
  (`schemaRelations`, `src/lint/dynamic-scope.js`). Rejected: leaving out
  only schemas that read the dynamic scope: more exact, but needs what
  each reads followed through everything it applies, for a rare case.
- **The message names the other schema** by index ("'anyOf/1'"), because
  it can be far away.
- **Known values next to their type are reported**
  (`anyOf: [{ "enum": ["a", "b"] }, { "type": "string" }]`). It's often
  on purpose, so editors suggest the values, but the report is true, and
  [configuration comments](configuration-comments.md) turn it off where
  it's meant. Of 44 findings in the 49 benchmark corpora schemas, 11 were
  that and 32 were mistakes.

## Duplicates (`src/lint/duplicate-schemas.js`)

`duplicate-all-of-any-of-schemas` and `duplicate-one-of-schemas` report a
schema that's the same as one before it (`sameExpression`).

- **In `allOf` and `anyOf`, the duplicate is one that can be left out:**
  the later one, unless something refers to or into it, or could
  (`referableSchemas`); then an earlier one nothing refers to, or none.
  Reporting the later one told the author to remove a schema a reference
  needs. In `oneOf` it's the later one: a value it matches fails either
  way.
- **Schemas in different resources aren't the same if either has a
  dynamic anchor**, for the reason above.
- **Only schemas with the same fingerprint are compared**
  (`expressionFingerprint`). Sameness is all or nothing, so one number
  per schema is enough, where implication needs
  [buckets by kind](../kernel/implies.md#ruling-pairs-out). 1,000 schemas
  with a `const` for a required property: 0.1 s, from 2.3 s
  (2026-11-24). Equal fingerprints are still compared.
- **The fingerprint follows applied schemas three deep.** Two schemas
  that apply themselves in different ways can be the same, and are alike
  to any fixed depth, which following until a schema repeats wouldn't be.
- **Checked on 2026-11-24**: same reports with and without it on the
  benchmark corpora and 1,500 generated schemas.

## `covered-one-of-schemas`

In `oneOf`, a schema that allows nothing another doesn't can never be the
one that passes. `coveredSchemas` finds them with the same comparison.

- **It's about the result**, so marks and annotations don't matter.
- **Two schemas that allow the same are both reported**: neither one's
  values can pass.
- **A schema that allows nothing isn't reported**, as far as `excludes`
  knows (`false`, limits that don't overlap). It has no values to fail.
- **It's a rule of its own** because the schema isn't redundant. It's why
  valid-looking values are rejected.

## `exclusive-one-of-schemas`

A `oneOf` whose schemas all exclude each other (the kernel's
[`excludes`](../kernel/implies.md)) says what `anyOf` of them says.

- **It's in `recommended`, as a warning.** 94% of the `oneOf`s in the
  benchmark corpora are like this. `anyOf` says less to check, and a user
  who prefers `oneOf` turns it off. `lint.test.js` checks `recommended`
  doesn't take exponential time on nested `oneOf`s (see
  [`implies`](../kernel/implies.md)).
- **The message is on the keyword**, once.
- **`anyOf` is the dialect's name for the keyword**, and nothing is
  reported in a dialect without it.
- **A `oneOf` of one schema isn't reported.** `mergeable-schemas` is.

## Rejected

- **Not reporting a schema that's only `const` or `enum` values.** It
  would miss `{ "const": 3 }` next to `{ "minimum": 0 }`, and a rule
  doesn't leave out what's true because it's sometimes meant.
- **Merging it with `duplicate-all-of-any-of-schemas`.** That rule also
  reports schemas that annotate the same, and "it's already there" is
  clearer for a copy.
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
  a `const` for a required property (3.3 s before pairs were ruled out),
  0.03 s each a `const`, 0.06 s requiring different properties. The rules
  don't share comparisons: `anyOf` and `oneOf` are different pairs, and
  `excludes` is a different question.
- **Keywords next to the `allOf` or `anyOf`** aren't compared with its
  schemas (`minimum: 5` next to `allOf: [{ "minimum": 3 }]`).
