# `resolve`

An optional hook for keywords that identify schemas (`$id`, `$anchor`,
`$dynamicAnchor`, legacy `id`/`$id`/`$ref`, `$recursiveAnchor`) or define
dialects (`$vocabulary`).

- It records effects (`setBaseUri`, `addAnchor`, `addDynamicAnchor`,
  `setReference`, `defineDialect`), applied after every keyword in the
  schema is seen, so keyword order doesn't matter.
- `setReference` makes the schema a reference node and discards the rest
  of it, messages included.
- `setBaseUri` and `setReference` take the reference as written. The
  resolver resolves it against the schema's base and reports it if it
  isn't valid, so a hook doesn't need the base URI (see
  [Identifiers](../../components/identifiers.md)).
