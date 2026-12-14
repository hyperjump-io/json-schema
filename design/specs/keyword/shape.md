# `shape`

Where the value contains schemas. The combinators are in
`src/keyword.d.ts`.

- **`shape` is `lower`'s input type.** The kernel parses the value by its
  shape, reports values that don't fit, and gives `lower` the value with
  schemas replaced by expressions (`apply` of the handle they'll compile
  to) and references resolved. So `lower` never looks for schemas, and
  `shape` can't disagree with what the keyword does.
- **The shape owns the JSON types** it describes, and the resolver reports
  a value that doesn't fit. A value where the shape says `"schema"` is a
  schema node even if it isn't an object or boolean (`invalid-schema`).
  Only alternatives are chosen by the value. A value matching none of
  them, or a map or array of the wrong type, is reported with the
  keyword's URI as the `ruleId` and is data.
- **`"data"`** as an alternative: only `itemPattern` uses one.
- **`"reference"`**: the resolver makes its node a reference node, like a
  schema that's a reference, so browser follows it, and lint and bundling
  find references by the AST without knowing keywords.
- **`"unappliedSchema"`**: `lower` gets its JSON.
