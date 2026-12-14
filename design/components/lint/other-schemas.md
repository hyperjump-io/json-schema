# Other schemas

Some rules need other schemas, like one that checks a reference to another
document finds something. They see what's in registries and what
`allowRetrieval` allows, and nothing else.

- Rules never create sessions, so the application's `allowRetrieval`
  applies without each rule remembering it.
- Rules don't use the session either. `documentForLint`
  (`src/lint/document.js`) is the one place lint retrieves, following
  every static reference up front. That retrieves no more than
  `evaluatorForLint`, which `recommended` uses. Rejected: rules taking
  `(session, tree)`, with helpers following references as needed. That
  needed session-keyed caches in five modules, `effectOf` found
  references again per keyword, and SchemaStore linted about 5× slower.
  Rejected: an object that hides the session and memoizes helpers, which
  keeps rules depending on something that retrieves.
- A `findSchema` result says what's at a URI, not what a reference
  expected, because a schema reference and one that isn't can share a
  URI. A reference that isn't to a schema (`toSchema: false`), like one
  to an OpenAPI Parameter Object, is read by its format's rules from
  `found`. `reference-without-target`, `reference-by-location`,
  `ignored-ref-siblings`, and `misplaced-dialect` leave it alone.
  Rejected: `reference-without-target` reporting one that finds nothing.
  Its message is about a schema; the format says what's right.
- A linted document isn't retrieved: the engine reads it, so rules get
  the linted nodes, even with problems, and standard input and editor
  buffers work. Rejected: adding the linted document to the session (browser's
  cache or a session registry). It means changing browser's cache from
  outside, a second session per file, or resolving the file twice, which
  fails if it has problems.
- What a URI finds is kept once, and the linted document's references
  are found first, so it's what that document's references find.
- `reference-without-target` is an error in `recommended` because
  `compile` fails on it.
- `reference-by-location` is one rule, because it's one mistake, a
  location where an identifier works everywhere. A file found both ways
  is two documents (an entry's `origin` maps the registry's copy to its
  file), which is why the rule was wanted. The message gives the
  identifier as an absolute URI, never `file:`, so it doesn't reveal
  paths. Rejected: only `file:` references, which misses URLs and
  embedded resources. Rejected: the identifier relative to the
  referencing schema, shorter but harder to read when bases differ.
- Schemas aren't trusted, but plugins are. A plugin could make its own
  unrestricted config, and nothing can stop code set on that. The
  restriction keeps a schema from making rules retrieve what it names.
