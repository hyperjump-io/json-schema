# What can be retrieved (`allowRetrieval`)

Schemas aren't trusted. A schema shouldn't be able to make an application
retrieve whatever it names, like an internal address over HTTP or a file
outside the project. So only what the application allows is retrieved, and
the default allows only what's local to it.

It's browser's (`HyperjumpConfig.allowRetrieval`), because browser does the
retrieving, and JRef documents aren't trusted either. How it works, where
it's checked, and its known limitations are in browser's
[What can be retrieved](https://github.com/hyperjump-io/browser/blob/v2/design/components/allow-retrieval.md).
This is how JSON Schema uses it.

- `SessionOptions.allowRetrieval` replaces the config's for one session.
  The CLI uses it for files with different settings.
- It's checked after embedded resources and the registry, so it covers
  `browse`, following references, `compile`, and meta-schemas found by
  `getDialect`, but not a registry's schema.
- A refusal is browser's network error with `cause.code`
  `ERR_RETRIEVAL_NOT_ALLOWED`, which `browse` and `compile` throw, or the
  `cause` of `getDialect`'s error for a meta-schema.
- Tools treat a refused URL as unknown and one that couldn't be retrieved
  as missing (see [Other schemas](../lint/other-schemas.md)). A server's
  `403` is unknown too, because a server that refuses doesn't say whether
  there's anything there.
- `[]` allows nothing, so only registries and embedded resources are
  used. The test suite runners and registry-only tests use it instead of
  a stack that can't fetch. Tests that read files from a temporary
  directory allow that directory.
