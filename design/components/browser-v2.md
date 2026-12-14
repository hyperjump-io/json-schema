# Browser v2

What this relies on from `@hyperjump/browser` v2. How each works, and why,
is in browser's [design docs](https://github.com/hyperjump-io/browser/blob/v2/design/README.md).

- It runs where browser does: Node.js 24, Chrome and Edge 126, Firefox
  131, and Safari 18.4, as `engines` and the install docs say.
- Browser is a peer dependency. Users make sessions, cache stores, and
  traces with their own import of it, and browser keeps response metadata
  in a module `WeakMap`, so two copies would lose redirects without an
  error. As a peer, a version conflict is an install error. Rejected:
  exporting what users need from browser here too, which makes it this
  package's API and still leaves two copies when a user imports browser.
- The JSON AST, generic over node annotations (`DocumentNode<T>`).
- A session is a `Hyperjump` made from a plain-value config, and
  documents are functions of a session. Bundling, linting, and dialects
  need only a `DocumentSession` and read documents as written
  (`reference: "manual"`). See [Sessions](sessions/README.md).
- A config's `registry` is asked before `allowRetrieval` and the stack,
  so registry schemas aren't retrieved (see
  [Registries](registries/README.md)). A refusal is a network error with
  `cause.code` `ERR_RETRIEVAL_NOT_ALLOWED` (see
  [What can be retrieved](sessions/allow-retrieval.md)).
- `session.state(key, init)` holds what lives as long as the session:
  registries, resources, and dialects built from meta-schemas.
- Retrieval is a stack of layers (`stack`), shared, with its HTTP cache,
  by sessions from a config that has one. Otherwise each session has
  browser's default stack, without an HTTP cache (see
  [JSON Schema as a media type](api/json-schema-media-type.md#sharing-the-http-cache)).
  Rejected: sessions from a config sharing a default stack with an HTTP
  cache in Node.js.
- A document is kept under the URL its response came from, so a
  retrieved schema's `$id` doesn't answer for another URL.
- Targets: a node and the retrieved document it's in, which every
  reference is followed from. A schema's resource is in its document's
  `embedded`, so compiling has its dialect, dynamic anchors, and document
  without lookups. Lowering reads schemas with the step functions
  (`jrefStep`, `jrefArrayIter`, `jrefObjectEntries`, `jrefVisit`), so
  nothing makes a target from a node. They take a tree the session
  didn't retrieve too, like a linted one.
- Embedded documents and anchors. A reference from a target finds the
  document's `embedded`, its root included, before retrieving. `anchors`
  map names to JSON Pointers per resource, so browser resolves fragments
  without this package's plugins.
- Media type plugins are plain values. The most specific match parses a
  response, and the first wins a tie, so `jsonSchemaConfig` puts JSON
  Schema, then JSON that can be a schema, before the options'
  `mediaTypes`. `parse` gets the response, with the `Content-Type`'s
  `schema` and `profile`, and the session a meta-schema is retrieved in.
  Nothing wraps what it throws, so a bad schema fails its retrieval with
  its `SchemaError`. A file's media type is the longest matching
  extension's.
- What `browse` returns is typed by the session's media types, since a
  reference can lead to any of them.
- A failure has a `cause.code` and the exact `url`. There are no error
  classes: a network error is `fetch`'s `TypeError` (like `ENOENT`), then
  `ERR_HTTP_STATUS`, `ERR_POINTER_*`, and `ERR_ANCHOR_NOT_FOUND`.
- Browser's identifiers are WHATWG URLs and this package's are IRIs, so
  media type plugins convert with `urlToIri`. JSON from nowhere, like an
  instance, gets a placeholder URL (`noUrl`), which nothing reads.
- `jsonValue` supports arrays and objects. `jrefValue` doesn't, because
  it would need to follow references.
- `fromJson` returns the document `rejsonParse` makes, and syntax errors
  as plain objects that become `VFileMessage`s where they're reported.
- Node locations are valid IRIs, each pointer segment percent-encoded
  (`appendToLocation`). Instance locations in output are JSON Pointers,
  not encoded.

## Known limitations

- A meta-schema retrieved to build a dialect isn't caused by the schema
  that needs it, so a trace doesn't show it under that schema. The
  resolver would need the response it's resolving to say so. A `file:`
  `$schema` is an error, so a web schema can't make a file be read this
  way.
- A redirect to a schema in a registry is retrieved: the registries
  answer a session's `fetch`, and browser follows redirects below that.
