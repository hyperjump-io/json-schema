# What a keyword group does (`src/lint/effect.js`)

Lint has no keyword facts only lint reads, like a default value. Whether
a keyword does anything comes from what it lowers to. `effect.js` says
what a keyword group does: `none`, `marks`, `marksAll`, or `some`. This
replaced `Keyword.default` and `keyword-with-default-value`.

- It follows what a group applies, so a schema with no effect counts as
  `true`, and follows references to what they found, into other
  documents too. One that can't be followed is `some`.
- Otherwise it's conservative: `any` or `one` with a schema that has an
  effect, and marks from a schema applied to a property or item, are
  `some`.
- A schema with a keyword that wasn't lowered is `some`
  (`isWhollyLowered`): its value is invalid, so what the fixed schema
  does isn't known.
- A sibling's default value lowers the same as leaving it out (see
  [Normal form](../../specs/kernel/normal-form.md)).

Rules built on it:

- **`keyword-without-effect`** reports a keyword whose group always passes
  and doesn't annotate or mark, and a sibling its reader lowers the same
  without (`minContains: 1`).
  - A keyword that only marks (`additionalProperties: true`) is reported
    only if nothing in its group reads marks and the group isn't open,
    because an `unevaluated*` in another document can read an open
    group's marks. The rule assumes only the root and definitions are
    referenced from elsewhere, which is what `open` says.
  - One that marks a required property isn't reported: it's how a schema
    says any value is allowed, and `required-property-not-defined` would
    report its absence, so the two rules would contradict. Rejected:
    `required-property-not-defined` not counting `true` and `{}` as
    defining a property, which leaves no way to say any value is meant.
  - A keyword without effect because of its siblings is reported, and by
    the rule about them too (`content-schema-without-media-type`).
  - Unknown keywords are `unknown-keyword`'s, in every dialect, since it's
    mostly a misspelling check whose `ignore` option wouldn't work if this
    rule reported them too.
- **`empty-catch-all-schema`** reports a keyword that applies a schema
  with no effect to every property or item others don't (`items: {}`,
  `unevaluatedProperties: true`). It's reported even when an
  `unevaluated*` could read its marks, because writing it is a mistake.
  Where nothing reads marks, `keyword-without-effect` reports it too, so
  turning this rule off still leaves catch-alls that do nothing reported.
  Rejected: `keyword-without-effect` leaving catch-alls to this rule,
  which would hide those (see [Rules](rules.md)).
- **`empty-then-else`** reports a `cases` branch (`then`, `else`, v1's
  `conditional`, `dependentSchemas`) whose schema has no effect.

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

`marksEvery` says whether a schema's keywords, other than one, mark every
property or item whenever they pass, following what they apply in place.
An `except` selector marks everything if `property` and pattern selectors
mark what it leaves out; likewise `eachItem` from an index and the `item`s
before it. An `unevaluated` selector or `itemSequence` marks everything.
What every branch of `any`, `one`, `cases`, and the switches marks counts.
An `unevaluated*` reads only its own schema's keywords, so what's around
it, and `open`, don't matter.

- **`unevaluated-without-effect`** reports an `unevaluated*` whose schema
  marks every property or item without it.

Both modules follow `apply` with `appliedSchemas` (`src/lint/applied.js`).
