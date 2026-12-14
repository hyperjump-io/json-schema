# Identification

Identity depends on the dialect, so a registry can't index its own
entries. It's indexed for each set of definitions it's used with.

- Entries are identified the first time a session looks for a schema in
  the registry. Identification is synchronous: it gets the dialect and
  runs only the root's resolve hooks (`identify` in
  `src/registry/registry-index.js`). Full resolution is lazy, when a
  session asks for the entry, and throws its problems then, like a
  retrieved schema.
- Identifying uses `JSON.parse`, and only the root keywords whose resolve
  hooks run become nodes. A tree with positions is much slower and only
  needed for a problem, so an entry added as text with a problem is parsed
  again for its position (see the CLI's
  [Workspace registry](https://github.com/hyperjump-io/cli/blob/main/design/benchmarks/workspace-registry.md)
  benchmark).
- An entry that can't be identified is found by its `retrievalUri`, and
  resolving it throws a `SchemaError` with its problems.
- An entry's dialect is in the definitions or defined by another entry in
  the registry the session sees (its root's `defineDialect` effect), so a
  meta-schema in the config's registry identifies the call's schemas, and
  the other way around. Entries identified with a registry's dialect
  aren't shared between indexes.
- An entry whose dialect isn't defined waits in a list by dialect URI.
  Nothing is retrieved to identify it. Waiting entries are tried again
  once the rest is identified, and the definitions never change, so
  that's the last time. When a lookup fails, the error names the dialects
  they wait for. A waiting entry is found by its `retrievalUri`, and resolving
  it gets its dialect with `getDialect`, which can find the meta-schema
  anywhere.
- A session sees a dialect an entry defines exactly when it sees the
  entry, because the dialect comes from the entry's resolved document.

## Known limitations

- Identification is synchronous and never retrieves, so a schema whose
  meta-schema is only retrievable is found by its `retrievalUri` but not
  by its `$id`.
