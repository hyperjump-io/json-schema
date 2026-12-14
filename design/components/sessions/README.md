# Sessions

With one document cache for a config's whole life, a registry for one
compilation would be visible to compilations running at the same time,
and nothing could be removed without leaving resolved documents behind
that depended on it. So state is separated by how long it lives.

## Two levels

| Level | What it is | What it has |
| --- | --- | --- |
| Long-lived | the config | the JSON Schema media types, with the definitions (keywords and their schemas, formats, dialects), the `registry` every call sees, and the stack, if it has one |
| Session | a `Hyperjump` made by `new Hyperjump(config)` | browser's session, its config's `registry`, the documents it retrieves, its resources, and the dialects it builds from meta-schemas |

- Anything that depends on registries, including every resolved
  document, belongs to a session and goes away with it.
- The config and session are browser's (see
  [Browser v2](../browser-v2.md)). A session is a `Hyperjump` with nothing
  added, so browser's functions take it, and it's traced and closed like
  any other. Rejected: a subclass whose `fetch` asks the registries (see
  [JSON Schema as a media type](../api/json-schema-media-type.md)), and a
  plain value, `{ hyperjump, jsonSchema, fetch, state, contextUrl,
  config }`, that copies some of a `Hyperjump`'s members and reaches the
  rest through `hyperjump`.
- This package adds `getDialect(session, uri)` to browsing. `browse` is
  browser's, exported as it is. `annotation` takes the config (see
  [Annotations](../validation-api/annotations.md)).
- `session.state` has the dialects a session built from meta-schemas and
  the registry entries it resolved that can't be shared. `getDialect`
  finds those and the definitions' dialects, which are found first. A
  session can have different resources for a URI (see
  [Schema AST](../../specs/schema-ast.md)).
- There's no default session. Browsing needs one, because a node needs
  one to follow references.
- An operation takes the config and starts a session for the call, so
  calls running at the same time can't see each other's registries (see
  [Validation API](../validation-api/README.md)). A compiled kernel is
  self-contained, so it doesn't need its session after compiling.
- A schema with problems fails its retrieval with its `SchemaError`,
  which `browse` and the operations throw unwrapped.
- Browser gives a plugin the session a document is retrieved in
  (`parse(response, session)`), so schemas are resolved in that session.
- `browse` and the `jref*` functions return a target whose node can be of
  any of the config's media types, because a reference can lead to any
  document the session can read. `Hyperjump<C>` has its config's type, so
  they're in the type. For a `Hyperjump<JsonSchemaConfig>`, the node is
  `unknown`, and `isSchemaNode` and `isSchemaDocument` narrow it.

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
  `parse`. It moves the dependency instead of removing it: resolving
  still needs the session, for dialects, and moving it needs a cache of
  resolved documents next to browser's, the `Content-Type`'s `schema` and
  `profile` parameters carried on the parsed document, and the check that
  a `.json` file is a schema moved out of the plugin. `parse` is where the
  response is, so it's where resolving belongs. Any media type that needs
  other resources to parse, like XML with external entities or JSON-LD
  contexts, needs the session there too.

## Contents

- [What can be retrieved](allow-retrieval.md)
- [The language server](language-server.md)
- [Registries](../registries/README.md)
