# Dialects from meta-schemas

- A meta-schema defines a dialect with a resolve hook that calls
  `defineDialect`. Only the document root can, because a meta-schema is
  found by URI with `browse`, and a URI only finds a document. Elsewhere
  it's ignored. `misplaced-vocabulary` reports it in a subschema, but not
  at an embedded resource's root, which is where it is in a bundled
  meta-schema.
- `getDialect(session, uri)` browses to the meta-schema (so a registry
  works). The dialect is identified by the URI asked for and cached in the
  session that asked, because that's where the URI is known. A defined
  dialect isn't replaced.
- A self-describing meta-schema (`$schema` is the URI it was retrieved
  from, or one that redirected to it) can't define its own dialect, which
  is needed to read it. Its dialect must be in the config, as 2019-09's
  and 2020-12's are.
- `getDialect` records which dialects each document waits on, by URI
  (`referencedFrom`), so a dialect waiting on the document that asks for
  it is an error instead of a deadlock: meta-schemas that depend on each
  other, a meta-schema with an embedded resource in the dialect of a
  schema waiting on it, or a document with an embedded resource in its
  own dialect. Every document's waits are recorded, because a schema
  being retrieved may be a dialect's meta-schema. A redirected document
  asks with all its URIs.

## Open questions

- **Embedded meta-schemas as dialects.** A bundle could have the
  meta-schemas its schemas use, so whoever uses it wouldn't need them
  separately. `$schema` would have to find a resource in the same document.
  Unclear: a main schema in an embedded dialect, which is needed to read
  the document that defines it, what order embedded resources are resolved
  in, and whether another document can use the dialect. Until then, a
  `$schema` that names one is an error, because its meta-schema can't be
  retrieved.

## Known limitations

- A meta-schema retrieved from a URI other than its `$schema`, without a
  redirect, isn't recognized as self-describing, so its dialect is looked
  up like any other.
