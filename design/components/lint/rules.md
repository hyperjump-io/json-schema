# Rules

- A rule's config is a severity in an array (`[rule, ["error"]]`); a bare
  `"error"` is taken as options, at the default severity, a warning.
- `recommended` is for JSON Schema. OpenAPI's presets, one per version,
  are `recommended` plus what's different, in
  [`@hyperjump/openapi`](https://github.com/hyperjump-io/openapi/blob/main/design/components/lint.md).
- A preset in another package that changes a rule is linked from the
  rule's page and says the setting on its own pages, because
  `rule-pages.test.js` can't see it. A preset that only includes another
  doesn't list its rules.
- A rule about what a schema means reads what keywords lower to, not
  keyword URIs, so it covers every keyword that says the same thing,
  including user-defined and v1's (`requireAllExcept` counts as
  `required`). Several keywords lowering to `typeIs` allow the types they
  all allow (`typeIsOf`). Rejected: reading only the first. Matching
  keyword URIs (see
  [Meaning comes from the kernel](../../principles/meaning-from-the-kernel.md))
  would also miss what `allOf` or `$ref` requires and draft-04's limits.
- A rule about how a keyword is written, or what the kernel doesn't say
  (what an annotation means), finds it by keyword URI, never by name, so
  it works in every dialect with the keyword and does nothing without it.
  A suggested keyword, like `const` in `single-value-range`, is the
  dialect's own name for the URI.
- Utilities in `src/lint/` know nothing about particular keywords; they
  read lowered schemas (see
  [Lowering for lint](../../specs/kernel/lowering-for-lint.md)).
- `mergeable-schemas` decides whether a schema can be moved by lowering
  the merged schema (`lowerSchemaForLint`) and comparing operations;
  that's what `nodeReader` is for, and why `lowerKeywords` reads through
  a `Reader`. Rejected: deciding from shapes (a map keyword combines if
  names differ): cheaper, but assumes a map's entries are independent,
  and still needs `required` by URI. Rejected: not combining a keyword in
  both, which drops `nodeReader` and `Reader` but loses those findings.
  Rejected: putting the merged schema in a document, which
  rebuilds `nodeReader`. If either of two schemas can be moved, but not
  both, like two with an `if` or two with a `$ref`, neither is reported,
  because which one to move is arbitrary and the `allOf` stays.
- Rules find nodes with `unist-util-visit`, because a node's type says
  what it is.
- A rule that looks up a schema by location builds the map from its tree,
  which matches `document.schemas`. Rejected: `document.schemaNodes`,
  which includes reached documents, so a boolean there would be
  understood but an object schema wouldn't. Seeing into other documents
  would need `document.reached` too, and changes what rules report.
- `lintRule` sorts a rule's messages, so rules don't each have to
  remember to. Merging rules' messages is a reporter's job.
- A rule reports everything it finds, even what another reports too
  (`unevaluatedProperties: true` next to `additionalProperties: false`;
  see [Lint reports what's true](../../principles/lint-reports-whats-true.md)).
  It leaves something
  out only so it's reported once, at the severity of a rule for a MUST
  (`keyword-allows-nothing` and `no-effect` skip what
  `empty-array` reports, and `relative-root-id` skips files, where the
  resolver reports it), or so another rule's configuration works:
  `keyword-implied-by-value` skips `type`, so
  `type-implied-by-value` can be off alone, and
  `no-effect` skips unknown keywords, so `unknown-keyword`'s
  `ignore` works.

- `missing-sibling` reports every keyword that has no effect without a
  sibling. They were a rule each, but only differed by keyword. Draft-04's
  exclusive limits are `exclusive-limit-without-limit`, because it's an
  error: draft-04 says the limit must be there. `if-without-then-else` is
  its own rule because an `if` alone still annotates.
- `unknown-keyword` reports `definitions` where it's `$defs`, and the other
  way around. That was `misnamed-definitions`, but it's a keyword from
  another dialect like any other, and `reference-without-target` reports
  the references that don't find a schema because of it.
- `inexact-dialect` reports v1 too, as a warning. That was
  `invalid-dialect-uri`, an error because v1 doesn't allow a fragment or a
  URI that isn't normalized. Each was reported by both rules, the fix is the
  same in every dialect, and the drafts before v1 don't allow one that
  isn't normalized either.
- `impossible-value` reports a `const` or `enum` value whatever keyword
  rejects it. Rejected: a rule of its own for `type`. The problem is the
  same, `type` in an applied schema was the other rule's anyway, and nothing
  needs one off without the other, unlike `type-implied-by-value`.
- `keyword-allows-nothing` reports `not: {}` only where `false` could replace
  the schema: in a dialect with boolean schemas, and without anything `false`
  can't say, like a `description`. A dialect doesn't say whether it has
  boolean schemas, so having `const` is what says so. Both came in draft-06.
- `keyword-allows-nothing` reports a `$ref` to a schema that allows nothing.
  Rejected: leaving it out as something done on purpose. `false` says it
  more clearly, and otherwise the schema it refers to is a mistake.

## Writing a rule

- Rules that differ only by keyword are one rule
  (`missing-sibling`), and so are rules for different dialects if
  keyword URIs make one work everywhere.
- Rule IDs are kebab-case and say what's found (`if-without-then-else`),
  not what to do.
- Check each draft for whether a MUST is validity or lint (see
  [Validity and lint](validity.md)), because some changed.
  `duplicate-array-items` covers draft-04's `enum`, which must be unique.
  The `enum` of draft-06 and later is `duplicate-enum-values`, a warning,
  because they say SHOULD. Rejected: `duplicate-enum-values` for draft-04
  too, which would make a MUST a warning.
- A rule some users' tools disagree with is still in `recommended` if
  it's usually right; that's what configuration is for
  (`type-implied-by-value` reports a `type` code generators may
  want). Style rules are in `recommended` too, like `mergeable-schemas`
  and `exclusive-one-of`. Much more opinionated ones, like
  whether `$defs` comes first or last, go in a style preset, when there
  is one. Matters of taste aren't rules: requiring
  `additionalProperties`, a `description` and `title`, or a prefix on
  unknown keywords.
- A rule that compiles a schema isn't in `recommended`, however likely its
  finding is a mistake, because of what it can cost on a large schema.
  None does: rules that need validity evaluate lowered schemas
  (`evaluatorForLint`).
- A rule whose premise the spec contradicts isn't written. Rejected:
  `contentMediaType` without `contentEncoding`. No encoding means the
  string isn't encoded, and the specs' own examples do that.
- Messages say what's wrong, not what to do, in the keyword's own name,
  accurately for every dialect the rule works in. `if` alone isn't "no
  effect" in 2019-09 and later, because its annotations count for
  `unevaluated*`, so its message is "'if' without 'then' or 'else' only
  collects annotations".
- A schema given as a value has no positions, so rules don't compare them.
  `inDocumentOrder` and `lastInDocument` (`src/lint/document-order.js`)
  order nodes in either.
- Each rule gets a `.d.ts` with a one-sentence summary and an `@see` link
  to its page, tests (including a dialect without the keyword and a
  property with the keyword's name), a page in `website/linting/rules/`
  that explains why it matters, with examples, a README row, in its topic's
  table and in alphabetical order, and a place in a preset.
- `invalid-default-or-example` reports a value that a schema gets from one
  it applies on the schema that rejects it, whatever else applies the same
  one. Rejected: reporting it where the value is, if any schema that applies
  it rejects it, which fired on shared definitions and base schemas, which
  have a value for themselves, or if they all do, which missed a use that
  rejects it whenever another allowed it.
