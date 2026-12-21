# Schemas aren't trusted

A schema can't make an application do what it didn't choose to, like
retrieve an internal address or a file outside the project. Code is
trusted: the application, its plugins, and the code that adds to a
registry.

- Only what the application allows is retrieved, and by default only
  what's local to it (see
  [`allowRetrieval`](../components/sessions/README.md#what-can-be-retrieved-allowretrieval)).
- A schema can't be identified by a `file:` URI, and a reference can't be
  written as one, so only a file can reference files, and only relative to
  itself (see [Schema validation](../components/schema-validation.md)).
- Request headers are a function of the URL, so credentials only go where
  they belong (see browser's
  [Request headers](https://github.com/hyperjump-io/browser/blob/v2/design/components/request-headers.md)).
- Lint rules use the session they're given, so a schema can't make a rule
  retrieve what it names (see [Other schemas](../components/lint/other-schemas.md)).
- Plugins are code, so nothing stops one that sets out to get around this.
