# Browser v2

How this package uses `@hyperjump/browser` v2, where no other document
says. How browser works, and why, is in its
[design docs](https://github.com/hyperjump-io/browser/blob/v2/design/README.md).

- Browser is a peer dependency. Users make sessions, cache stores, and
  traces with their own import of it, and browser keeps response metadata
  in a module `WeakMap`, so two copies would lose redirects without an
  error. As a peer, a version conflict is an install error. Rejected:
  exporting what users need from browser here too, which makes it this
  package's API and still leaves two copies when a user imports browser.
- A document is kept under the URL its response came from, so a
  retrieved schema's `$id` doesn't answer for another URL.
- A schema document's `anchors` map names to JSON Pointers per resource,
  so browser resolves fragments without this package's plugins.
- The most specific media type plugin parses a response, and the first
  wins a tie, so `jsonSchemaConfig` puts JSON Schema, then JSON that can
  be a schema, before the options' `mediaTypes`. Nothing wraps what
  `parse` throws, so a bad schema fails its retrieval with its
  `SchemaError`.
- JSON from nowhere, like an instance, gets a placeholder URL (`noUrl`),
  which nothing reads.

## Known limitations

- A meta-schema retrieved to build a dialect isn't caused by the schema
  that needs it, so a trace doesn't show it under that schema. The
  resolver would need the response it's resolving to say so. A `file:`
  `$schema` is an error, so a web schema can't make a file be read this
  way.
- A redirect to a schema in a registry is retrieved: the registries
  answer a session's `fetch`, and browser follows redirects below that.
