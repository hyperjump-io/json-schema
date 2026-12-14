# Bundling (`src/bundle/`)

`bundle(config, uri, options)` makes a compound schema document the way
2020-12 describes, in any dialect: every referenced document is embedded
in the main schema's definitions with its identifier, so no reference
changes. Its options are `alwaysIncludeDialect`,
`definitionNamingStrategy`, and `externalSchemas`. See also
[Open questions](#open-questions).

- Like `compile`, it makes a session from `SessionOptions`, so the
  registry and `allowRetrieval` decide what can be bundled.
- Everything is retrieved first (documents and their dialects), then the
  bundle is made without retrieving. Rejected: retrieving dialects as
  each document is embedded.
- References are found by reading each whole document as written, so
  unused definitions are bundled. Bundling what compiling loaded would
  follow any keyword, but misses unused definitions, which is what a
  library of definitions is. Not followed: references not to a schema
  (`toSchema: false`, see [schema AST](../specs/schema-ast.md)),
  `$recursiveRef` and v1's `$dynamicRef` (they never leave the document),
  and custom keywords. References are loaded ahead, as compiling does
  (see [The kernel](kernel/README.md)), so documents are retrieved at the
  same time.
- A resource already in the bundle, even nested in an embedded document,
  isn't followed again. That's checked across every gathered document,
  which is why bundling keeps its own gathering loop instead of browsing
  with references followed.
- A bundle has one resource per URI. Two documents with a resource of the
  same URI must have identical ones, or it's a `duplicate-id` problem.
- A document is found with `browse` and `reference: "manual"`, so it's
  whole, even if its root is a `$ref`. If its URI isn't the one the
  reference used, the reference wouldn't find it in the bundle, so that's
  an error rather than a broken bundle.
- The schema AST serializes back to the original text, so documents are
  embedded with `jsonValue` and nothing is restored. An existing
  identifier is replaced, because a relative one would resolve against
  the bundle. A plain-name fragment in a draft-04 `id` is kept: it's an
  anchor.
- `$schema` is on the main schema and on an embedded schema in another
  dialect (or every one, with `alwaysIncludeDialect`), first, because the
  resolver reads it to know which keyword is the `$id`. draft-04–07
  dialects are written with an empty fragment, as their meta-schemas
  are. The main schema's dialect decides where it can go, because the
  bundle is read in it.
  - Draft-04–07 only allow it at the root (`misplaced-dialect`), so
    embedding another dialect is an error: another implementation would
    read it in the main dialect. One in the same dialect never gets
    `$schema`, even with `alwaysIncludeDialect`. Rejected: writing it
    anyway, which fails `misplaced-dialect` and validates differently
    elsewhere.
  - 2019-09 says a document's resources should share a dialect, so
    `embedded-dialect-change` warns. 2020-12 and later, and custom
    dialects, allow anything.
  - The restricting dialects are the bundler's own list of URIs, as they
    are `misplaced-dialect`'s. Rejected: finding draft-04–07 by
    draft-07's `$id` keyword, which `misplaced-dialect` didn't, and a
    shared table, which is two lists of three URIs.
- A schema can't be identified by a `file:` URI (see
  [Schema validation](schema-validation.md)), so a bundle of files is
  identified by the `id` option, and each embedded file by its path
  relative to the main schema, resolved against `id`. References don't
  change and still find the same schemas. Embedded files stay resources,
  so `$dynamicRef`, `#` references, and annotations are the same.
  Embedding a file without an identifier or `id` is an error naming the
  option. `id` must be absolute, not a file, with no fragment. It's named
  for what it sets, not "base URI", which is what references resolve
  against.
  - Rejected: a file's bundle without an identifier, which the rule
    about `file:` identifiers makes invalid.
  - Rejected: rewriting references into the bundle
    (`#/$defs/address/...`), which makes an embedded file not a resource
    and changes how its references and dynamic anchors resolve.
  - Rejected: making up an identifier (`tag:`), which two bundles would
    both claim.
- A schema given as a value without `$id` gets a per-call `urn:uuid:`,
  which isn't written: like a file, it gets `id` or no identifier. Its
  relative references can't find anything, so nothing changes. Rejected:
  writing the URI, which made every bundle different.
- `false` is embedded as `{ "not": {} }`, because only an object can have
  an identifier. `true` is `{}`.
- In draft-04–07, a root `$ref` replaces the whole object, so an embedded
  document or a main schema with one is an error: it can't have an
  identifier. A main schema that's only a `$ref` with nothing to embed is
  returned as it is, because its dialect isn't recorded.
- Meta-schemas aren't bundled: `$schema` isn't a reference, and
  `getDialect` doesn't look in embedded resources. A meta-schema that
  defines a dialect (`definedDialect`) and that a `$ref` refers to can't
  be embedded, which is an error: only a document's root defines one (see
  [Dialects from meta-schemas](dialects/from-meta-schemas.md)), so it
  wouldn't work as a meta-schema in the bundle. Rejected: removing its
  `$vocabulary`, for the same reason. Make it an external schema.
- Errors give document URIs relative to the working directory (see
  [Local paths in messages and output](file-uris.md)).
- Tests run the bundle test cases in every dialect, with both naming
  strategies: the bundle, compiled alone, must give the same DETAILED
  errors and annotations as its sources.

## Open questions

- **Portable bundles.** A folder of schemas (a tar?) rather than one
  document, so schemas move between machines and implementations (a JS
  frontend and a C# backend) and are restored in one step, straight into
  a registry. Paths would be the retrieval URIs. Unclear: how paths map to
  URIs, whether `$id`-less schemas need a base, and what other
  implementations would need. It's only worth it if they read the same
  format, so it would be agreed with them, not decided here.
