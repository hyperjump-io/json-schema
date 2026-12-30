# Schema validation

v1 evolves compatibly, so it doesn't allow unknown keywords, and there's
no static v1 meta-schema: what's valid depends on what the implementation
supports, user-defined keywords included.

- Schemas are validated keyword by keyword, in every dialect, never
  against a meta-schema. Unsupported keywords are reported by the
  dialect's `unknownKeywords`. Meta-schemas are for dev-time tooling.
- The resolver is a plain function, and `jsonSchemaResolve` is a unified
  plugin over it, so code that only loads schemas loads neither `unified`
  nor `vfile` (see [Bundle size](../benchmarks/bundle-size.md)).
  Keywords report with `context.message` for the same reason.
- Its one `await` is `getDialect`. Rejected: resolving in rounds, like
  compiling (see [Compile and evaluate](kernel/README.md)), to take
  dialects instead of the session. A dialect decides which properties are
  keywords and where subschemas are, so a round can't get past a missing
  one (see [The API grows for general needs](../principles/api-grows-for-general-needs.md)).
  A session finds each dialect once.
- A schema is always checked. A trusted schema that must start fast can
  be compiled once and restored with `restore`, which doesn't resolve.
- The resolver reports a value that doesn't fit its keyword's shape (see
  [Keywords](../specs/keyword/README.md)), and the keyword's `check`
  reports everything else. A check is code, not a schema: keyword schemas
  almost all said "a non-negative integer" or "a string", needed an
  internal registry, a validator per keyword, and v1 in every
  `JsonSchema`, and gave generic BASIC errors. A check's messages are
  specific and placed on the value that's wrong.
- A check runs right after its keyword's value is annotated, so it can
  tell which parts are schemas. It isn't called for a value that couldn't
  be parsed, or for keywords a reference ignores. `$schema` has no check:
  the resolver reports on it when it finds the dialect.
- A problem's `valueLocation` is read from its node after the document is
  resolved. A node gets its location when its schema's base URI is known,
  which is after some problems are found, like an unknown keyword. Reading
  it when the problem was found left it off those.
- `file:` URIs are errors in every dialect (messages quote them as
  written):
  - As an identifier written as one. A file is where a schema is, not
    what it is, so the identifier would differ on another machine.
    Outside a file, browser refuses the document too, so it can't get
    around the rule that only files can reference files.
  - As a relative `$id` at the root of a file, which would say the file is
    somewhere it isn't. In an embedded schema, a relative `$id` is
    allowed. It's as portable as a relative reference, and works the same
    from a file as from a server. Rejected: refusing it there too, which
    was the rule until 2026-12-26 and only made files stricter.
  - As a reference. It wouldn't find the same schema elsewhere, and in a
    bundle it would name the file, not the embedded schema. Files use
    relative references. A `file:` one has no URI, and in draft-04–07
    doesn't replace its schema. An embedded resource with a non-file
    identifier can't reference the file it's in, so that file needs an
    identifier.
  - As `$schema`, for the same reason. A meta-schema in a file is found
    by its `$id` in a registry, like the CLI's workspace registry.
    Rejected: finding a meta-schema by its path. The JSON-or-schema media
    type reads a `.json` file whose `$schema` is a file as JSON: that's an
    instance naming its schema.
- In draft-04–07, a `$ref` replaces its schema, and its siblings are
  plain JSON, `definitions` included. A reference is a scalar, as JRef
  says, so a JSON Pointer can't go into it. `ignored-ref-siblings` reports
  them, and its page says to wrap the `$ref` in an `allOf`. An `$id` next to a root `$ref` is ignored
  too, so a registry schema without a retrieval URI can't be found, and
  the error says why.
  - Rejected: keeping the schemas in `definitions` next to a `$ref`, as
    `typescript-json-schema` generates. A pointer would go into a
    reference in a schema but not in JRef, so every document would have
    to say which. Lint would still report it, because other
    implementations might ignore it, and a bundle can't have it (see
    [Bundling](bundling.md)).
  - Rejected: finding schemas in every `$ref` sibling without applying
    them, which makes identifiers in ignored keywords identify schemas
    and has lint report on schemas never evaluated.
- A reference to a location that isn't a schema (like `definitions` in
  2020-12) is an error (`reference-without-target`,
  `misnamed-definitions`). Rejected: applying it as a schema in the
  referring resource's dialect. Resolved registry entries are shared
  between sessions and can't change, so across documents it needs a copy
  resolved when the reference is followed, a second mechanism that puts
  resolving in lowering and hides those schemas from lint and the
  language server. Working only within a document isn't worth having.
  OpenAPI's
  [External references](https://github.com/hyperjump-io/openapi/blob/main/design/components/documents.md#external-references)
  follow from it.
- The resolver accepts what it can recover from, and lint reports it (see
  [Validity and lint](lint/validity.md)): a misplaced `$schema` or
  `$vocabulary`, duplicates where items must be unique, empty arrays that
  can't be empty, and draft-04's exclusive limits without their limits.
  What stays an error can't be understood one way:
  duplicate ids and anchors, an `$id` with a fragment, invalid and `file:`
  identifiers, values of the wrong type, regular expressions that don't
  compile, dialects that can't be found, and unsupported keywords and
  formats.
