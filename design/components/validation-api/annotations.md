# Annotations

- `annotate` returns `{ output, status, node }`. Annotations are
  `node.data.annotations`, a `Map` of annotation keyword URI to values.
- `annotation(config, node, keyword, dialectUri)` (`src/annotation.js`)
  takes a keyword URI the definitions have (unknown keywords without the
  fragment), or a name in the dialect (v1 by default), where an unknown
  name is an unknown keyword. The dialect must be in the definitions, so
  one from a meta-schema is read by URI (see
  [JSON Schema as a media type](../api/json-schema-media-type.md#annotation)).
  Rejected: taking a session, which would have to be the one that built
  the dialect, and an operation's session is its own, so a new one never
  has it. Rejected: the result carrying a bound `annotation`, a function
  in every annotator result that's otherwise data.
- There's no `annotatedWith`: unist utilities find annotated
  nodes. Annotations don't record their schema location; the new output
  format spec's flat list would.
- Annotations stay plain data on each node, attached when evaluation
  ends, so they work with the unified ecosystem. Attaching is most of the
  cost beyond evaluating (about 0.21 ms for `tsconfig`'s 3,433
  annotations, against 0.07 ms to record them). Rejected, because
  annotations wouldn't be on the nodes until `annotation` reads them: the
  flat list of node and annotation ids, indexed on first ask; arrays of
  ids on each node, turned into the `Map` on first read.
- In a broken (error-tolerant) tree, keywords skip `json-missing` and
  `json-invalid` nodes, and `required` counts a property with a missing
  value as present, so the syntax error is its only error.
- The language server's extra information (schema locations, evaluated
  branches, annotations from failing schemas) comes from evaluation
  plugins.
- **Annotations from failing schemas are dropped**, as the spec says.
  Plugins see every one (the `annotation` hook). Rejected: an `annotate`
  option to keep them, a behavior the spec doesn't have, in the main API
  and every annotator, for one user a plugin already serves.
