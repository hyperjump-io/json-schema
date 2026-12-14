# Schema groups (`src/lint/schema-group.js`)

A schema group is the schemas that apply to the same instance as a schema
(in place, through `allOf`, `$ref`, and so on). Rules like
`required-property-not-defined` look across a group.

- What applies in place or to children comes from the expressions, not
  keyword URIs. An `apply` outside a property or item operation is in
  place; its links say whether it's under `not` (`negated`) or a `cases`
  condition (`condition`), read by `isNegated` and
  `invalid-default-or-example` instead of the URIs of `not` and `if`.
- A schema an `opaque` operation applies isn't linked, and a reference in
  one makes the group `unknown`.
- A schema only annotated (`contentSchema`) or not applied (`then`
  without `if`) is open and not applied, like one in `$defs`.
- A `$dynamicRef` that doesn't use the dynamic scope (`dynamicApply`) is
  followed like `$ref`.
- `mergeable-schemas` reads `readsMarks`.

## What says a keyword's type (`keyword-without-type`)

`keyword-without-type` reports a keyword for one type where nothing that
has to pass whenever it applies says the value's type.

- **A schema says the type if it can't pass every type**, from its
  keywords and what they apply in place: `all` passes the types they all
  pass, `any` and `one` the types any does.
- **A schema that doesn't is fine if every schema that applies it in place
  says**, or it's only applied under a `cases` condition that says
  (`then`, a dependent schema). A schema that's a reference is the one
  applied if the `apply` is of its URI. A schema applied to a value of its
  own (`isAppliedToAValue`), or that nothing in the document applies, has
  nothing above it; other documents may say.
- **It's reported once per group**, on the first such keyword, so one
  missing `type` isn't a message on every schema under it.
- Rejected: a `type`, `const`, or `enum` anywhere in the group saying the
  type for all of it. A schema in an `anyOf` doesn't have to pass, so
  `anyOf: [{ "enum": ["a"] }, { "pattern": "^a" }]` passed non-strings
  unreported. On the 49 benchmark corpora schemas that gave 11 reports
  and this gives 33 (20 in `ui5-manifest` for that shape, 2 for a schema
  referenced both with and without a `type`).
- Rejected: fine if any schema that applies it says. The others still
  pass other types.

## What has to pass (`src/lint/in-place.js`)

`keywordsThatMustPass` is a schema's keywords and those of schemas it
applies in place that must pass whenever it does: an `apply` that's a
keyword's expression or in its `all`, followed on. `any`, `one`, `not`,
and `cases` don't have to pass. It's found from the expressions, because
group links don't say which schemas must pass without keyword URIs.

- `contradictory-limits` compares all their limits (`boundsInPlace`), and
  `required-property-not-allowed` what they require with what they don't
  allow. Rejected: looking at one schema, which misses contradictions
  across `allOf` or `$ref`.
- `required-property-not-allowed` also reports a property an
  `unevaluated` `eachProperty` rejects when nothing else in the keyword's
  schema might mark it (`mightMarkProperty`, the other bound from
  `marksEvery` on the same walk). What isn't known (`opaque`,
  `dynamicApply`, `inline`, a reference that can't be followed, a keyword
  that couldn't be lowered) might mark anything. The walk starts at the
  keyword's schema (`MustPass.schema`), not seeing what schemas applying
  it mark. Rejected: ignoring `unevaluatedProperties` because what's
  evaluated depends on the instance. Whether anything could evaluate a
  name doesn't.
- A keyword from an applied schema is credited to the keyword that
  applied it (`creditedKeyword`), and the message names it ("'maximum' in
  '$ref'"), because the applied schema can be anywhere.
- When both sides come from the same applied schema, it's reported in
  that schema's own group only.
- Each applied schema is followed once, within the document.
- `contradictory-limits` compares only a schema's own `maxProperties`
  with what's required, which already follows applied schemas, so it
  isn't reported twice.
- Rejected: following `schemaGroup`'s links. They go both ways and include
  schemas that don't have to pass, and telling them apart would take
  keyword URIs.

## Required properties (`src/lint/required-properties.js`)

`contradictory-limits` compares `maxProperties` with the fewest properties
a valid object can have (required properties, dependencies, `allOf` and
`$ref`, the smallest `anyOf` branch, `if`/`then`/`else`), with a message
on the limit and on each keyword that requires some.
`impossible-property` finds a property no valid object can have. It still
credits a schema to the keyword whose value it's in, by location, which is
about the document.
