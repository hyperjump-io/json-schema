# Default dialects (`defaultDialects`)

- A document's dialect is the first of:
  1. Its `$schema` (or its containing resource's)
  2. A `dialectUri` given as a value, for what has no URL: a registry
     entry's, `resolveSchema`'s and `jsonSchemaResolve`'s, or an
     operation's for a schema given as a value (a boolean schema's way)
  3. Its `Content-Type`'s `schema`/`profile` parameter, which the server
     says about that one document
  4. `defaultDialects`
- `defaultDialects` maps URLs to dialect URIs. It's a config and a
  session option, and a session's replaces the config's, so a tool with
  settings per folder, like the CLI, needs no config per folder.
- Keys follow browser's rule for `headers` and `allowRetrieval`: a key
  ending in `/` covers every URL under it, and the longest match wins.
  Keys are compared parsed, without fragments. Relative keys resolve
  against the session's `contextUrl` when it's first used. An absolute
  `file:` key works, but only on one machine.
- Exact keys are a `Map`, and only prefixes are tried one by one, so the
  CLI's expanded globs cost nothing.
- The rule is copied from browser's `src/url-entries.js`. Rejected:
  exporting it from browser, an API only this would use. Rejected:
  browser holding URL-keyed maps for other packages, which puts this
  package's concern in browser.
- A JSON document matching a key, without a top-level `$schema`, is a
  schema in that dialect, the same rule as `$schema`. A top-level
  `openapi` makes it an OpenAPI document whose Schema Objects get the
  dialect (see
  [OpenAPI documents](https://github.com/hyperjump-io/openapi/blob/main/design/components/documents.md)).
  A key under which data files live reads them as schemas, so keys should
  name schemas' folders or files.

Rejected:

- `defaultDialectUri`, one dialect for every schema. It couldn't make JSON
  documents schemas, or instance files would be read as schemas, so it
  only helped documents that were schemas already. A key is the user
  naming those documents.
- `defaultDialectUri` taking URL prefixes or a function too. Two options
  for one thing.
- Globs as keys. A library that runs in browsers can't match them without
  a dependency.
- A document being a schema because it's used as one (by `compile` or a
  `$ref`). It's parsed once, before that's known, so it would be upgraded
  in place, and what a tool sees in a file would depend on what used it
  first. A mistaken `$ref` to a data file would find a schema allowing
  almost everything instead of an error.

## Known limitations

- `file:` keys aren't compared by real path, as `allowRetrieval`'s are, so
  through a symlinked working directory the default can be missed. It's
  not a security check, so that's the only cost.
