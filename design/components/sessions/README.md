# Sessions

With one document cache for a config's whole life, a registry for one
compilation would be visible to compilations running at the same time,
and nothing could be removed without leaving resolved documents behind
that depended on it. So state is separated by how long it lives: the
config is long-lived, and anything that depends on registries, including
every resolved document, belongs to a session and goes away with it.

- A session is a `Hyperjump` with nothing added, so browser's functions
  take it, and it's traced and closed like any other. Rejected: a
  subclass (see
  [JSON Schema as a media type](../api/json-schema-media-type.md)), and a
  plain value, `{ hyperjump, jsonSchema, fetch, state, contextUrl,
  config }`, that copies some of a `Hyperjump`'s members and reaches the
  rest through `hyperjump`.
- There's no default session. Browsing needs one, because a node needs
  one to follow references.
- A compiled kernel is self-contained, so it doesn't need its session
  after compiling.
- A schema with problems fails its retrieval with its `SchemaError`,
  which `browse` and the operations throw unwrapped.

Rejected:

- `browse`, `getDialect`, and `annotation` as session methods. They'd
  forward to browser's functions, and `browse` would be browser's with
  another call shape.
- `browse` typed as returning a schema's. A reference can lead to a JRef
  or JSON document.
- The config's media types left out of a session's type. A session could
  find a node of the application's media type, which the type wouldn't
  say.
- Resolving after retrieving, to take the session out of browser's
  `parse(response, session)`. It moves the dependency instead of removing
  it: resolving still needs the session, for dialects, and moving it
  needs a cache of resolved documents next to browser's, the
  `Content-Type`'s `schema` and `profile` parameters carried on the parsed
  document, and the check that a `.json` file is a schema moved out of the
  plugin. `parse` is where the response is, so it's where resolving
  belongs. Any media type that needs other resources to parse, like XML
  with external entities or JSON-LD contexts, needs the session there
  too.

## What can be retrieved (`allowRetrieval`)

Why it exists is [Schemas aren't trusted](../../principles/schemas-arent-trusted.md).
It's browser's, because browser does the retrieving, and JRef documents
aren't trusted either. How it works, where it's checked, and its known
limitations are in browser's
[What can be retrieved](https://github.com/hyperjump-io/browser/blob/v2/design/components/allow-retrieval.md).
This is how JSON Schema uses it.

- A refused meta-schema is the `cause` of `getDialect`'s error.
- Tools treat a refused URL as unknown and one that couldn't be retrieved
  as missing (see [Other schemas](../lint/other-schemas.md)). A server's
  `403` is unknown too, because a server that refuses doesn't say whether
  there's anything there.
- The test suite runners and registry-only tests use `[]`, which allows
  nothing, instead of a stack that can't fetch. Tests that read files
  from a temporary directory allow that directory.

## The language server

- Its `allowRetrieval` is the workspace folder. The library compares real
  paths, so a symlink can't lead outside it.
- Workspace schemas with an absolute `$id` go in a registry, with their
  path as the `origin`. An edit makes a new registry for the next session.
- Schemas without an `$id` are retrieved from their `file:` URIs. Files
  aren't HTTP cached, so a new session sees the edits.
- A new session for each change sees a consistent snapshot, and the old
  one is dropped. Validators compiled in an old session have to be
  compiled again. The URIs a validator was compiled from (its kernel's
  handles) could be exposed for that.
