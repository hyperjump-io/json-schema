# Redundant, covered, and exclusive schemas (`src/lint/redundant-schemas.js`)

`redundant-all-of-any-of-schemas` reports a schema in `anyOf` that allows
nothing another one doesn't, and a schema in `allOf` that allows
everything another one does. `redundantSchemas` finds them from what the
keywords lower to: an `any` or `all` of `apply`s, compared with the
kernel's [`implies`](../kernel/implies.md).

- **Only what's sure is reported.** `implies` doesn't know every
  implication, so the rule misses some, like a `pattern` that's stricter
  than another.
- **A schema has to do nothing but pass or fail.** One that annotates
  isn't reported, and one that marks properties or items isn't reported
  if its schema's group reads marks or is open, as in
  `keyword-without-effect` ([What a keyword group does](effect.md)). The
  other schema's marks and annotations don't matter, because it stays.
- **A schema something could refer to isn't reported**, or one with such
  a schema in it: what a static reference in the document or one it
  reaches finds, a schema with an identifier (`$id`), and one with an
  anchor or a dynamic anchor (`referableSchemas`). Leaving it out breaks
  the reference. An identifier or anchor counts without a reference to
  it, because it's there to be referred to, and another document could.
  A `$defs` nothing refers to doesn't count.
- **A schema that applies the keyword's schema in place isn't the
  reason.** In `anyOf: [{ "$ref": "#" }, { "type": "string" }]`, a string
  passes the reference, but only because of the second schema, and
  without it nothing passes. `implies` is right that it does. What's
  wrong is leaving the schema out, so it's the rule that checks
  (`appliesInPlace`). Applying the schema to a property or an item is
  fine, because that's about a smaller value.
- **Of two schemas that allow the same, the later one is reported**,
  unless it has another effect and the earlier one doesn't. Then the
  earlier one is the one that can be left out.
  `duplicate-all-of-any-of-schemas` reports the ones that are written the
  same too, since a rule reports everything it finds ([Rules](rules.md)).
  It also reports duplicates that annotate the same, which this doesn't.
- **Only the document's own schemas are compared**, like
  `sameExpression`. A reference into another document implies only a
  reference to the same place.
- **A schema with a keyword that wasn't lowered isn't known**
  (`isWhollyLowered`), for `implies` and for `sameExpression`. Its value
  isn't valid, and compared by its other keywords the schema was a
  duplicate of, or implied by, one without the keyword.
- **A schema applied through a resource with a dynamic anchor isn't
  known**, unless it's the resource the keyword is in. `implies` takes a
  schema that two expressions apply to have the same result in both, and
  one that reads the dynamic scope doesn't if the two reach it through
  resources with different anchors. Two resources that each apply a list
  of `$dynamicRef: "#T"` and define `T` differently are a list of strings
  and a list of numbers. The schemas of one keyword start with the same
  scope, which has their own resource's anchors, so only another resource
  with a dynamic anchor can change it (`schemaRelations`, with
  `src/lint/dynamic-scope.js`). Rejected: leaving out only schemas that
  read the dynamic scope, which is more exact but needs what each schema
  reads followed through everything it applies, for a case that's rare.
- **The message names the other schema** by its index in the keyword
  ("'anyOf/1'"), because the reason is a schema that can be far away in a
  long `anyOf`.
- **Known values next to their type are reported**, like
  `anyOf: [{ "enum": ["a", "b"] }, { "type": "string" }]`. It's often
  written on purpose, so editors suggest the values, and the report is
  still true. Turning a rule off where it's on purpose is what
  [configuration comments](configuration-comments.md) are for. Of the 44
  findings in the 49 schemas of the benchmark corpora, 11 were that, and
  32 came from a mistake.

## Duplicates (`src/lint/duplicate-schemas.js`)

`duplicate-all-of-any-of-schemas` and `duplicate-one-of-schemas` report
a schema that's the same as one before it (`sameExpression`).

- **In `allOf` and `anyOf`, the duplicate is one that can be left out.**
  It's the later one, unless something refers to it or into it, or could
  by a name (`referableSchemas`, in `src/lint/referable.js`, which
  `redundantSchemas` uses too). Then it's an earlier one nothing refers
  to, and none if something could refer to them all. The keywords that
  make a schema referable don't lower, so the two are still the same.
  Reporting the later one told the author to remove a schema a reference
  needs, and `redundant-all-of-any-of-schemas` reported the other of the
  pair. In `oneOf` it stays the later one: the message is that a value it
  matches fails, which is so for either.
- **Two schemas in different resources aren't the same if either
  resource has a dynamic anchor**, for the reason above: what they apply
  could read the scope each one adds to.
- **Only schemas with the same fingerprint are compared**
  (`expressionFingerprint`), so a long `anyOf` doesn't have every pair
  compared. Being the same is all or nothing, so one number for each
  schema is enough, where implication needs
  [buckets by kind](../kernel/implies.md#ruling-pairs-out). On
  2026-11-24, 1,000 schemas with a `const` for a required property took
  0.1 s, from 2.3 s.
- **The fingerprint follows applied schemas three deep, and no further.**
  Two schemas that apply themselves in different ways can still be the
  same, like one that applies itself to its items and one that does it
  through two other schemas. Written out to any one depth they're alike,
  which following until a schema comes up again wouldn't be.
- **Schemas with the same fingerprint are still compared**, so a number
  two different schemas share only costs a comparison.
- **Checked on 2026-11-24**: the two rules report the same on the
  benchmark corpora and on 1,500 generated schemas with it and without.

## `covered-one-of-schemas`

In `oneOf`, a schema that allows nothing another one doesn't can never be
the one that passes: every value it allows matches both, and fails.
`coveredSchemas` finds them with the same comparison.

- **It's about the result, so marks and annotations don't matter.** A
  schema with a `title` is reported.
- **Two schemas that allow the same are both reported**, because neither
  one's values can pass. `duplicate-one-of-schemas` reports the later one
  too.
- **A schema that allows nothing isn't reported**, as far as `excludes`
  knows: one that excludes `pass`, like `false`, `not: {}`, or limits
  that don't overlap. It implies every schema, but it has no values to
  fail.
- **It's a rule of its own**, like `duplicate-one-of-schemas`, because the
  schema isn't redundant. It's why valid-looking values are rejected.

## `exclusive-one-of-schemas`

A `oneOf` whose schemas all exclude each other (the kernel's
[`excludes`](../kernel/implies.md)) says what `anyOf` of them says.
`exclusiveSchemas` finds them.

- **It's in `recommended`, as a warning.** 94% of the `oneOf`s in the
  benchmark corpora are like this, so it reports a lot. `anyOf` says less
  to check, and a user who prefers `oneOf` for alternatives turns it off.
  It was left out of the presets at first. Its comparisons took
  exponential time on schemas that are each a `oneOf` of the next one
  twice, which `lint.test.js` checks for `recommended`, until `excludes`
  compared two sides once (see [`implies`](../kernel/implies.md)).
- **The message is on the keyword**, once, not on each schema.
- **`anyOf` is the dialect's name for the keyword**, like `const` in
  `single-value-range`, and nothing is reported in a dialect without it.
- **A `oneOf` of one schema isn't reported.** `mergeable-schemas` reports
  that.

## Rejected

- **Not reporting a schema that's only `const` or `enum` values**, so the
  idiom isn't reported by default. It would also miss `{ "const": 3 }`
  next to `{ "minimum": 0 }`, and a rule doesn't leave out what's true
  because it's sometimes meant.
- **Merging it with `duplicate-all-of-any-of-schemas`.** A duplicate is
  two schemas that imply each other, but that rule also reports schemas
  that annotate the same, and "it's already there" is a clearer message
  for a copy.

- **A rule for a `oneOf` whose schemas might match the same value.**
  `excludes` not knowing that they can't isn't knowing that they can.
  `covered-one-of-schemas` reports the case that's sure.
- **A rule for schemas in `allOf` that exclude each other.** The
  benchmark corpora have none, and the rules for limits, values, and
  required properties report the ones in one schema.

## Open questions and limitations

- **A schema that allows nothing in a way `excludes` doesn't know**, like
  a `pattern` nothing matches, is reported by `covered-one-of-schemas` if
  another schema allows everything it could, though it has no values to
  fail.
- **Schemas the kernel can't tell apart cheaply are all compared**
  ([Ruling pairs out](../kernel/implies.md#ruling-pairs-out)), so for
  them the time grows with the square of how many there are: objects
  that require nothing, or schemas that each have an `anyOf` of their
  own. On 2026-11-24, an `anyOf` or `oneOf` of 1,000 schemas took
  `redundant-all-of-any-of-schemas` and `covered-one-of-schemas` about
  0.1 s each where the schemas have a `const` for a required property,
  0.03 s where each is a `const`, and 0.06 s where they're objects that
  require different properties. Before pairs were ruled out, the first
  took 3.3 s. The rules don't share what they compare, because `anyOf`
  and `oneOf` are different pairs, and `excludes` is a different
  question.
- **Keywords next to the `allOf` or `anyOf`** aren't compared with its
  schemas, so `minimum: 5` next to `allOf: [{ "minimum": 3 }]` isn't
  reported.
