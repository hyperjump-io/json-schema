# What a keyword group does (`src/lint/effect.js`)

Lint has no keyword facts only lint reads, like a default value. Whether
a keyword does anything comes from what it lowers to. This replaced
`Keyword.default` and `keyword-with-default-value`.

- A schema with a keyword that wasn't lowered is `some`: its value is
  invalid, so what the fixed schema does isn't known.
- `no-effect` doesn't report a keyword that's all that defines a required
  property: it's how a schema says any value is allowed, and
  `required-property-not-defined` would report its absence, so the two
  rules would contradict. Rejected: `required-property-not-defined` not
  counting `true` and `{}` as defining a property, which leaves no way to
  say any value is meant.
- `no-effect` replaced `keyword-without-effect`, `empty-catch-all-schema`,
  and `empty-then-else`. They made the same claim, that something can be
  removed, and which one reported it depended on whether it was a keyword's
  value (`propertyNames: {}` or `then: {}`). Something that has no effect
  because of what's around it is another rule's, whose message says why
  (`unevaluated-without-effect`, `redundant-all-of-any-of-schemas`). A
  keyword that reads siblings and lowers to `pass` does nothing because of
  them (`contentSchema`, `additionalItems`).
- It reports the outermost thing with no effect, since what's in it goes
  with it.
- It leaves out anything a reference finds, or could find by a name
  (`referableSchemas`).
- A keyword that marks everything (`marksAll`) is reported unless
  something in its group reads the marks. In an open group, something
  outside the document could, but marking everything leaves an
  `unevaluated*` nothing to do. Marking particular properties (`marks`)
  is a reason to write one, so that isn't reported in an open group.
- `unknown-value` reads marks too, but it isn't counted as a reader. It
  reads all of them, so nothing that marks would ever be reported. Its
  page says to describe the values, with a `type` or a `description`,
  which both rules accept, and not to add `true`, which this one reports.

## A schema applied in more than one place

`effectOf` and `markedBy` remember what each schema does for one call, so
a schema applied in several places is followed once. Without it, schemas
that each apply the next one twice double the work per level;
`no-effect` took a minute on 22 of them.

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
