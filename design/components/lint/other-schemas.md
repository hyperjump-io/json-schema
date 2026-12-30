# Other schemas

Some rules need other schemas, like one that checks a reference to another
document finds something. They see what's in registries and what
`allowRetrieval` allows, and nothing else.

- Rules never create sessions, so the application's `allowRetrieval`
  applies without each rule remembering it.
- Rules don't use the session either. `documentForLint`
  (`src/lint/document.js`) is the one place lint retrieves, following
  every static reference up front. That retrieves no more than
  `evaluatorForLint`, which `recommended` uses (see
  [Pass values, not what provides them](../../principles/pass-values.md)).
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
  buffers work. Rejected: adding the linted document to the session as a
  session registry, which means a second session per file or resolving
  the file twice, which fails if it has problems. Adding it to browser's
  cache would change it from outside (see
  [Browser stays a generic client](../../principles/browser-stays-generic.md)).
- What a URI finds is kept once, and the linted document's references
  are found first, so it's what that document's references find.
- `reference-without-target` is an error in `recommended` because
  `compile` fails on it, unless it's in a definition nothing uses. Its
  message is made from the error's code and URL, not the error's message,
  which is for developers and gives a random URN for a schema without an
  identifier.
- `reference-by-location` is one rule, because it's one mistake, a
  location where an identifier works everywhere. A file found both ways
  is two documents (an entry's `origin` maps the registry's copy to its
  file), which is why the rule was wanted. The message gives the
  identifier as an absolute URI, never `file:`, so it doesn't reveal
  paths.
- Schemas aren't trusted, but plugins are. A plugin could make its own
  unrestricted config, and nothing can stop code set on that. The
  restriction keeps a schema from making rules retrieve what it names.
