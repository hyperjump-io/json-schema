# Dialects from meta-schemas

- A meta-schema defines a dialect with a resolve hook that calls
  `defineDialect`, recorded as `JsonSchemaDocumentNode.definedDialect`.
  Only the document root can, because a meta-schema is found by URI with
  `browse`, and a URI only finds a document. Elsewhere it's ignored and
  `misplaced-vocabulary` reports it. Rejected: embedded resources
  defining dialects, which nothing could find.
- An undefined dialect is the one its meta-schema defines.
  `getDialect(session, uri)` browses to the meta-schema (so a registry
  works), which must be a schema. The dialect is identified by the URI
  asked for and cached in the session that asked, because that's where
  the URI is known. A defined dialect isn't replaced.
- A self-describing meta-schema (`$schema` is the URI it was retrieved
  from, or one that redirected to it) can't define its own dialect, which
  is needed to read it. Its dialect must be in the config, as 2019-09's
  and 2020-12's are. Custom meta-schemas normally use one of those.
- `getDialect` records which dialects each document waits on, by URI
  (`referencedFrom`), so a dialect waiting on the document that asks for
  it is an error instead of a deadlock: meta-schemas that depend on each
  other, a meta-schema with an embedded resource in the dialect of a
  schema waiting on it, or a document with an embedded resource in its
  own dialect. Every document's waits are recorded, because a schema
  being retrieved may be a dialect's meta-schema. A redirected document
  asks with all its URIs (`responseMeta(response).redirects`).

## Known limitations

- A self-describing meta-schema's dialect has to be added. One retrieved
  from a URI other than its `$schema`, without a redirect, isn't
  recognized as self-describing, so its dialect is looked up like any
  other.
