# The rule catalogue

Rules were ported from the linter-agnostic catalogue at
https://github.com/Karan-Palan/json-schema-lint-rules (`rules/*.json`), a
list of candidates, not a spec. All 77 are handled: ported, merged, or not
ported for a reason below. Its names are a starting point, and change
whenever a better one, or a broader rule, suits.

- Rules that differ only by keyword are one rule (`then_without_if` and
  `else_without_if` are `then-else-without-if`), and so are dialect pairs
  (`_draft`, `_modern`) if keyword URIs make one work everywhere.
- Rule IDs are kebab-case and say what's found (`if-without-then-else`),
  not what to do.
- A MUST is validity unless the implementation recovers from it, which
  makes it lint at `error` (see [Validity and lint](validity.md)). Check
  each draft, because some changed. `duplicate_required_values` is
  `duplicate-array-items`, which also covers `type`, `dependentRequired`,
  `dependencies`, and draft-04's `enum`, which must be unique. The `enum`
  of draft-06 and later stays `duplicate-enum-values`, a warning, because
  they say SHOULD. Rejected: `duplicate-enum-values` for draft-04 too,
  which would make a MUST a warning.
- A rule some users' tools disagree with is still in `recommended` if
  it's usually right; that's what configuration is for
  (`type-implied-by-const-or-enum` reports a `type` code generators may
  want). Style rules are in `recommended` too, like `mergeable-schemas`
  and `exclusive-one-of-schemas`. Much more opinionated ones, like
  whether `$defs` comes first or last, go in a style preset, when there
  is one. Matters of taste weren't ported
  (`explicit_additional_properties`, `require_description_title`,
  `unknown_keywords_prefix`).
- A rule that compiles a schema isn't in `recommended`, however likely its
  finding is a mistake, because of what it can cost on a large schema.
  None does: rules that need validity evaluate lowered schemas
  (`evaluatorForLint`).
- A catalogue rule whose premise the spec contradicts isn't ported.
  `content_media_type_without_encoding` says `contentMediaType` means
  nothing without `contentEncoding`, but no encoding means the string
  isn't encoded, and the specs' own examples do that.
- Messages are rewritten. The catalogue's say what to do; ours say what's
  wrong, in the keyword's own name, accurately for every dialect the rule
  works in. `if` alone isn't "no effect" in 2019-09 and later, because
  its annotations count for `unevaluated*`, so its message is "'if'
  without 'then' or 'else' only collects annotations".
- Each rule gets a `.d.ts` that explains why it matters, tests (including
  a dialect without the keyword and a property with the keyword's name), a
  page in `website/linting/rules/` with examples, a README row, and a
  place in a preset. `src/lint/rule-pages.test.js` lints each page's
  examples as the site does and checks the messages, README row, and
  severity the page lists.

## Rules of our own

Added when porting turns up a mistake the catalogue doesn't cover:
`keyword-allows-nothing`, `const-or-enum-value-for-disallowed-type`,
`required-property-not-allowed`, `keyword-without-type`, `required`
against `maxProperties` in `contradictory-limits`,
`const-or-enum-value-rejected`, `required-dependent-property`,
`unevaluated-without-effect`, `reference-by-location`,
`redundant-all-of-any-of-schemas`, `covered-one-of-schemas`,
`exclusive-one-of-schemas`, and `invalid-default-or-example` checking
values against the schemas that apply theirs.

- `invalid-default-or-example` reports a value only if none of the
  schemas that apply it allows it. A shared definition has a value for
  itself, and one use with a limit it doesn't meet doesn't make it wrong
  for the others. Reporting it when any rejected it fired on shared
  definitions and base schemas. One that only one schema applies is still
  reported.
- `keyword-implied-by-const-or-enum` covers
  `enum_validation_keywords_default`. It and `const-or-enum-value-rejected` cover `const_and_enum`: `enum`
  next to `const` is a keyword like any other. Rejected: a
  `const-and-enum` rule, because those two cover it.
- `empty_enum` is `keyword-allows-nothing`, which reports any keyword
  nothing is valid against, like an empty `type`. Rejected: an
  `empty-enum` and an `empty-type` rule, one per keyword.
