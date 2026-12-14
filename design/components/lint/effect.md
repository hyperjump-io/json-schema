# What a keyword group does (`src/lint/effect.js`)

Lint has no keyword facts only lint reads, like a default value. Whether
a keyword does anything comes from what it lowers to. This replaced
`Keyword.default` and `keyword-with-default-value`.

- A schema with a keyword that wasn't lowered is `some`: its value is
  invalid, so what the fixed schema does isn't known.
- `keyword-without-effect` doesn't report a keyword that marks a required
  property: it's how a schema says any value is allowed, and
  `required-property-not-defined` would report its absence, so the two
  rules would contradict. Rejected: `required-property-not-defined` not
  counting `true` and `{}` as defining a property, which leaves no way to
  say any value is meant.
- Rejected: `keyword-without-effect` leaving catch-alls to
  `empty-catch-all-schema`, which would hide the ones that do nothing when
  that rule is off (see [Rules](rules.md)).

## A schema applied in more than one place

`effectOf` and `markedBy` remember what each schema does for one call, so
a schema applied in several places is followed once. Without it, schemas
that each apply the next one twice double the work per level;
`keyword-without-effect` took a minute on 22 of them.

- In `effectOf`, a schema that applies one being followed is `some`, as
  is every schema back to it, which is what each is on its own, so
  results are kept.
- In `markedBy`, a schema being followed marks nothing more, since its
  marks are already counted. That's only so from there, so a result isn't
  kept if a schema was left out on the way.
- It's kept for one call, not the document. A document cache would be
  state that outlives what it's for.

## What's evaluated (`src/lint/evaluated.js`)

An `unevaluated*` reads only its own schema's keywords, so for
`unevaluated-without-effect`, what's around it, and `open`, don't matter.
