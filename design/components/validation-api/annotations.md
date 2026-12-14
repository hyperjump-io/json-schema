# Annotations

- `annotation(config, node, keyword, dialectUri)` (`src/annotation.js`)
  takes a config, not a session (see
  [JSON Schema as a media type](../api/json-schema-media-type.md#annotation)).
  Rejected: taking a session, which would have to be the one that built
  the dialect, and an operation's session is its own, so a new one never
  has it. The result doesn't carry a bound `annotation` (see
  [Results are plain data](../../principles/plain-data.md)).
- There's no `annotatedWith`: unist utilities find annotated nodes.
  Annotations don't record their schema location; the new output format
  spec's flat list would.
- Annotations stay plain data on each node, attached when evaluation
  ends, so they work with the unified ecosystem. Attaching is most of the
  cost beyond evaluating (about 0.21 ms for `tsconfig`'s 3,433
  annotations, against 0.07 ms to record them), but storing ids to index
  later would leave them off the nodes (see
  [Results are plain data](../../principles/plain-data.md)).
- In a broken (error-tolerant) tree, `required` counts a property with a
  missing value as present, so the syntax error is its only error.
- The language server's extra information (schema locations, evaluated
  branches, annotations from failing schemas) comes from evaluation
  plugins.
- **Annotations from failing schemas are dropped**, as the spec says.
  Plugins see every one (the `annotation` hook), which is how one that
  needs them keeps them (see
  [The API grows for general needs](../../principles/api-grows-for-general-needs.md)).
