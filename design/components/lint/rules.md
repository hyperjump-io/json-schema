# Rules

- Rules and presets are in `src/lint/`. A rule is made with `lintRule`,
  which wraps `unified-lint-rule`'s (see
  [Configuration comments](configuration-comments.md)), with origin
  `json-schema-lint:<name>`. Its config is a severity in an array
  (`[rule, ["error"]]`, `[rule, [2, options]]`); a bare `"error"` is taken
  as options, at the default severity, a warning.
- Exports: `lint/rules/<name>`, `lint/recommended`, and utilities as
  `lint`, for rules in other packages.
- Presets bundle rules with settings, like
  `remark-preset-lint-recommended`; a `.hyperjumprc` uses one and adjusts
  rules. The CLI loads plugins with the `hyperjump` prefix.
- `recommended` is for JSON Schema. OpenAPI's presets, one per version,
  are `recommended` plus what's different, in
  [`@hyperjump/openapi`](https://github.com/hyperjump-io/openapi/blob/main/design/components/lint.md).
  A later entry for a rule replaces the earlier setting.
- A rule page says its setting in each preset that lists it, or "Not in
  a preset.", checked by `rule-pages.test.js`. A preset that only
  includes another doesn't list its rules. A preset in another
  package that changes a rule is linked from the rule's page and says the
  setting on its own pages, because the test can't see it.
- A rule about what a schema means reads what keywords lower to, not
  keyword URIs, so it covers every keyword that says the same thing,
  including user-defined and v1's (`requireAllExcept` counts as
  `required`). Messages name the keywords an operation came from
  (`cameFrom`). Several keywords lowering to `typeIs` allow the types they
  all allow (`typeIsOf`), and if that's none, the schema allows nothing,
  so `keyword-for-disallowed-type` doesn't report its keywords. Rejected:
  reading only the first `typeIs`. Rejected: matching keyword URIs for
  meaning. That misses what `allOf` or `$ref` requires and draft-04's
  limits, and needs a URI table per dialect.
- A rule about how a keyword is written, or what the kernel doesn't say
  (what an annotation means), finds it by keyword URI, never by name, so
  it works in every dialect with the keyword and does nothing without it.
  A suggested keyword, like `const` in `single-value-range`, is the
  dialect's own name for the URI.
- A rule leaves out what a rule for a MUST reports, so it's reported once,
  at that rule's severity: `keyword-allows-nothing` and
  `keyword-without-effect` skip what `empty-array` reports.
- `mergeable-schemas` finds schemas from lowered operations, so one-schema
  `anyOf` and `oneOf` count like `allOf`. It decides whether a schema can
  be moved by lowering the merged schema (`lowerSchemaForLint`) and
  comparing operations; that's what `nodeReader` is for, and why
  `lowerKeywords` reads through a `Reader`. Declared `siblings` are
  checked too, because a keyword that doesn't lower can read a sibling
  lowering doesn't show, so only a keyword in both schemas needs lowering
  (`required` split across `allOf`). Rejected: deciding from shapes (a
  map keyword combines if names differ): cheaper, but assumes a map's
  entries are independent, and still needs `required` by URI. Rejected:
  not combining a keyword in both, which drops `nodeReader` and `Reader`
  but loses those findings. Rejected: lowering only the combined keyword,
  still a value outside a document. Rejected: putting the merged schema
  in a document, which rebuilds `nodeReader`.
- Rules find nodes with `unist-util-visit`, because a node's type says
  what it is. Rejected: browser's `jrefFindAll`, which is for following
  references from a target, needs a session, and waits; a rule has the
  tree, and `document.found`. Schema node types allow error children, so
  rules type schemas as `JsonSchemaNode`.
- A rule that looks up a schema by location builds the map from its tree,
  which matches `document.schemas`. Rejected: `document.schemaNodes`,
  which includes reached documents, so a boolean there would be
  understood but an object schema wouldn't. Seeing into other documents
  would need `document.reached` too, and changes what rules report.
- Utilities in `src/lint/` know nothing about particular keywords; they
  read lowered schemas (`LintDocument.schemas`; see
  [Lowering for lint](../../specs/kernel/lowering-for-lint.md), and
  [every keyword](../../specs/kernel/every-keyword.md) for the operations
  each one lowers to). A rule
  that needs to know whether a value is valid uses `evaluatorForLint`
  instead of compiling.
- `lintRule` sorts a rule's messages into document order, stably, after
  configuration comments filter them. Rules working from operations find
  things in operation order, and sorting in each rule would mean every
  rule remembering to. Merging rules' messages is a reporter's job.
- A rule reports everything it finds, even what another reports too
  (`unevaluatedProperties: true` next to `additionalProperties: false`),
  or turning one off would hide the other's findings. It leaves something
  out only so another rule's configuration works:
  `keyword-implied-by-const-or-enum` skips `type`, so
  `type-implied-by-const-or-enum` can be off alone, and
  `keyword-without-effect` skips unknown keywords, so `unknown-keyword`'s
  `ignore` works.
