# Other schemas

Some rules need other schemas, like one that checks a reference to another
document finds something. They see what's in registries and what
`allowRetrieval` allows, and nothing else.

- The resolve step puts the file's session on
  `file.data.jsonSchemaSession`. Rules never create sessions, so the
  application's `allowRetrieval` applies without each rule remembering it.
- Rules don't use the session either. `documentForLint(tree, file)`
  (`src/lint/document.js`) is the one place lint retrieves. It follows
  every static reference in the file and what they reach, transitively,
  and returns a `LintDocument`: what this document's schemas lower to
  (`schemas`), what reached documents' do (`reached`), what each
  reference found (`found`), schemas by location, dialects, and
  definitions. It's built once per tree and session; a reached document
  is lowered once per session. Every helper is a synchronous function of
  it, except `lowerSchemaForLint`, which lowers a schema a rule made.
  Following every reference up front retrieves no more than
  `evaluatorForLint`, which `recommended` uses. Rejected: rules taking
  `(session, tree)`, with helpers following references as needed. That
  needed session-keyed caches in five modules, `effectOf` found
  references again per keyword, and SchemaStore linted about 5× slower.
  Rejected: an object that hides the session and memoizes helpers, which
  keeps rules depending on something that retrieves.
- References are loaded ahead, as compiling does (see
  [The kernel](../kernel/README.md)), so documents are retrieved
  concurrently. The identifier of each target is found too, for
  `reference-by-location`, so no rule finds anything itself.
- `findSchema(session, uri, options)` (`src/lint/find-schema.js`) finds
  what a reference would, without following one it finds: browser's
  `browse` with `reference: "manual"` (see
  [Referenced schemas](../referenced-schemas.md)), with failure as a
  result. It isn't in the API, so rules can't retrieve; a URI no
  reference names is found by `documentForLint`. Results: `found` (node),
  `not-a-schema` (node and reason), or `missing` or `unknown` (reason as
  an error), so a rule can say why.
- Only a definite absence is `missing`: no such file, HTTP 404 or 410, or
  a fragment or anchor that points to nothing. Anything else is
  `unknown` (a refused URL, a scheme like `urn:`, other failures, a
  document with problems). Rules report `missing`, not `unknown`, or
  every reference to a published schema, or to one already reported,
  would be reported.
- `not-a-schema` is something there that isn't a schema. A result says
  what's at a URI, not what a reference expected, because a schema
  reference and one that isn't (`toSchema: false` in the
  [schema AST](../../specs/schema-ast.md)) can share a URI. The other
  kind, like an OpenAPI Parameter Object, is read by its format's rules
  from `found`. Its document is reached like a found schema's.
  `reference-without-target`, `reference-by-location`,
  `ignored-ref-siblings`, and `misplaced-dialect` leave it alone.
  Rejected: `reference-without-target` reporting one that finds nothing.
  Its message is about a schema; the format says what's right.
- A linted document isn't retrieved: the engine reads it, so the session
  doesn't have it. A reference is followed from its own target
  (`findSchema`'s `from`). Rules get the linted nodes, even with
  problems, and nothing is read again, so stdin and editor buffers work.
- Rejected: adding the linted document to the session (browser's cache
  or a session registry). It means changing browser's cache from outside,
  a second session per file, or resolving the file twice, which fails if
  it has problems.
- A reference back to the linted file from another document goes through
  the session, which retrieves it: the same text for the CLI. The
  language server's `file:` plugin reads open files from their buffers.
- What a URI finds is kept once, and the linted document's references
  are found first, so it's what that document's references find. Static
  references in every dialect are found: a `$ref` keyword, or a schema
  that's a reference (draft-04 through draft-07). Dynamic references
  aren't, because what they find depends on evaluation.
- `reference-without-target` reports a static schema reference whose
  target is `missing` or `not-a-schema` (like `#/definitions/foo` in
  2020-12), inside the document or not, with `findSchema`'s reason. It's
  an error in `recommended` because `compile` fails on it.
- `reference-by-location` reports a static reference whose base differs
  from the canonical URI of what it finds: a file or URL for a schema
  with an `$id`, or a JSON Pointer into an embedded resource. One rule,
  because it's one mistake, a location where an identifier works
  everywhere, and the spec says a pointer SHOULD NOT cross into an
  embedded resource. A file found both ways is two documents (an entry's
  `origin` maps the registry's copy to its file), which is why the rule
  was wanted. It's reported only if the identifier finds the schema in
  the session, or the reference couldn't use it. The message gives the
  identifier as an absolute URI, never `file:`, so it doesn't reveal
  paths. Rejected: only `file:` references, which misses URLs and
  embedded resources. Rejected: the identifier relative to the
  referencing schema, shorter but harder to read when bases differ.
- Schemas aren't trusted, but plugins are. A plugin could make its own
  unrestricted config, and nothing can stop code set on that. The
  restriction keeps a schema from making rules retrieve what it names.
