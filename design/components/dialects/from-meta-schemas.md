# Dialects from meta-schemas

- A meta-schema can define a dialect. A resolve hook calls
  `defineDialect` with the dialect without its URI (`DialectDefinition`),
  and the resolver records it on the document
  (`JsonSchemaDocumentNode.definedDialect`). Only the document's root
  defines a dialect, because a meta-schema is found by its URI with
  `browse`, and a URI only finds a document. An embedded resource's URI
  only finds it from a reference in the same document. Anywhere else,
  it's ignored, and `misplaced-vocabulary` reports it. Rejected: an
  embedded resource defining a dialect, which nothing could find.

- A dialect that isn't defined is the one its meta-schema defines.
  `getDialect(session, uri)` gets the meta-schema with `browse`, so
  it can come from a registry, and it must be a schema. The dialect is
  identified by the URI it was asked for, which can be any URI the
  meta-schema is found by. It's cached in each session that uses it, because
  that's where the URI it was asked for is known. A dialect that's already
  defined isn't replaced.
- A self-describing meta-schema (its `$schema` is the URI it was retrieved
  from, or one that redirected to it) can't define its own dialect, because
  the dialect is needed to find out what it defines. Its dialect has to be
  in the config, as the built-in 2019-09 and 2020-12 are. Custom
  meta-schemas normally use `$schema` for one of those, so they still
  define their dialects.
- A document that needs a dialect waits for it, and a dialect waits for
  the document at its URI, which is its meta-schema. `getDialect` records
  which dialects each document is waiting on, by the document's URI
  (`referencedFrom`), for as long as it waits. A dialect that's waiting
  on the document that asks for it is an error instead of waiting forever:
  meta-schemas that depend on each other, a meta-schema with an embedded
  resource in the dialect of a schema that's waiting on it, or a document
  with an embedded resource in the document's own dialect.
  - Every document's waits are recorded, not only a meta-schema's. A
    schema that's being retrieved is the document a dialect with its URI
    would be loaded from.
  - A redirect gives a document more than one URI. The media type plugins
    give the resolver the URIs that redirected to the response
    (`responseMeta(response).redirects`), and it asks with all of them.

## Known limitations

- A self-describing meta-schema's dialect has to be added. One retrieved
  from a URI other than its `$schema`, which didn't redirect to it, isn't
  recognized as self-describing, so its dialect is looked up like any
  other.
