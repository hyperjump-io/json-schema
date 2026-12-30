# Schema groups (`src/lint/schema-group.js`)

A schema group is the schemas that apply to the same instance as a schema
(in place, through `allOf`, `$ref`, and so on). What applies in place
comes from the expressions, not keyword URIs, and so do `negated` and
`condition`, which `isNegated` and `invalid-default-or-example` read
instead of the URIs of `not` and `if`.

## What says a keyword's type (`keyword-without-type`)

- Rejected: a `type`, `const`, or `enum` anywhere in the group saying the
  type for all of it. A schema in an `anyOf` doesn't have to pass, so
  `anyOf: [{ "enum": ["a"] }, { "pattern": "^a" }]` passed non-strings
  unreported. On the 49 benchmark corpora schemas that gave 11 reports
  and this gives 33 (20 in `ui5-manifest` for that shape, 2 for a schema
  referenced both with and without a `type`).
- Rejected: fine if any schema that applies it says. The others still
  pass other types.
- Every keyword that nothing says the type for is reported. Rejected: one
  for each group, because one `type` fixes the others too.
- If some uses of a definition have a type, the ones that don't are
  reported, on the reference, because the definition is fine for the
  others. If none do, the definition's keywords are, unless it's in
  another document. Rejected: always the references, which repeats one
  missing `type` at every use (86 reports instead of 51 on the benchmark
  corpora schemas).

## What type a keyword's value can be (`src/lint/types-in-place.js`)

A keyword is reported if the `type`s that have to pass wherever its schema
applies don't allow what it applies to: its own, the ones it applies, and
the ones around the schemas it's in, but not the ones that refer to it. A
definition can be meant for other types too. `keyword-for-disallowed-type`,
`fractional-limit-for-integer`, `multiple-of-one`,
`single-value-range`, and `unsafe-integer-limit` use it.

## What has to pass (`src/lint/in-place.js`)

`keywordsThatMustPass` is found from the expressions, not from
`schemaGroup`'s links. The links go both ways and include schemas that
don't have to pass, and telling them apart would take keyword URIs.

- Rejected: `contradictory-limits` and `contradictory-required`
  looking at one schema, which misses contradictions across `allOf` or
  `$ref`.
- `contradictory-required`'s walk for what might mark a property
  starts at the keyword's schema (`MustPass.schema`), not seeing what
  schemas applying it mark. Rejected: ignoring `unevaluatedProperties`
  because what's evaluated depends on the instance. Whether anything
  could evaluate a name doesn't.
- A message names the keyword that applied a schema ("'maximum' in
  '$ref'"), because the applied schema can be anywhere.
- `contradictory-limits` and `redundant-limit` both compare how many items
  and properties there can be with what `required`, `contains`,
  `items: false`, and `additionalProperties: false` say
  (`src/lint/allowed-counts.js`, `src/lint/required-properties.js`).
- `branchesInPlace` finds the schemas in `anyOf` and `oneOf`, which a rule
  checks with what has to pass alongside them, because one that
  contradicts it never matches. `then`, `else`, and dependent schemas
  aren't included: one that can't pass can be a way to forbid what the
  condition matches. `contradictory-required` does look at what they
  require, because requiring a property that isn't allowed isn't a way to
  forbid something. It doesn't look at what they don't allow.
- `read-only-and-write-only` uses both too. The spec says either keyword
  is true for a value if any schema that applies to it says so, so a
  `false` doesn't undo a `true` in another schema.
- When both sides come from the same applied schema, it's reported in
  that schema's own group only.
- `contradictory-limits` leaves out an applied schema's `maxProperties` if
  what that schema requires is already too many, so it isn't reported
  twice.
- `impossible-value` reports an applied schema's `enum` only if every value
  is rejected, because the schema can be used elsewhere, where the others
  are valid.
- `redundant-required` compares what's required only sometimes, or in a
  schema that's written in place, with what always is, and a schema's own
  `required` only with referenced schemas. Two places that each require a
  property aren't both reported, because removing both would change what's
  valid.
- `property-names-type` checks the schemas written in a `propertyNames`
  schema, and reports a referenced schema only if its `type` rejects every
  name. Rejected: reporting a definition's `"type": "string"`, because it
  can have an effect where else the definition is used.
- `contradictory-not` leaves a `const` or `enum` to `impossible-value`, which
  says which values are rejected.
- `impossible-property` still credits a schema to the keyword whose value
  it's in, by location, which is about the document.
