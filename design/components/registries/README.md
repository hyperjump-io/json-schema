# Registries (`SchemaRegistry`)

- Entries are in a private field, and the modules that index a registry
  iterate it, which gives the same entry objects, so what's cached from
  them is shared. Rejected: a module-level `WeakMap` of each registry's
  entries, a private field kept outside the registry.

## Answering a session

- `get` answers with a `DocumentResponse`, which has the resolved
  document, so an entry is resolved once for every session that can share
  it (see [Making sessions cheap](#making-sessions-cheap)), and its `origin` is
  on the document. It works because browser gives a plugin the response
  `fetch` returned, not a copy. Rejected: responses with the entry's text,
  which each session would resolve again.
- Why it isn't a layer on the stack, and when a miss is explained, are in
  [A registry in browser](../api/json-schema-media-type.md#a-registry-in-browser-identification-here).

## Entries

- A schema is also found by its `retrievalUri`, as a retrieved one is by
  where it was retrieved from. The JSON-Schema-Test-Suite and a language
  server's references by relative path need it. Its `$id` is still its
  canonical URI.
- A schema is kept as JSON text. Rejected: keeping the value, which a
  caller could change, and `structuredClone`, which copies a value only to
  stringify it later.
- A schema added as a value has no positions: its text is the registry's,
  so a line and column wouldn't be anywhere its author could find. It's
  resolved from `JSON.parse` and `fromJs` instead of browser's parser,
  which reads `JSON.stringify`'s text the same way. Building the tree of
  a 46–393 KB schema is about 5 times as fast warm and 3 to 10 times on
  the first call, and compiling took 0.76 times as long by geometric
  mean on `jsonschema-benchmark`'s 36 schemas.
  - The entry is marked with `stringified`, a property that isn't
    enumerable or in `SchemaRegistryEntry`. Rejected: a documented field,
    which adds to the API only to say how an entry is parsed, and a
    `WeakSet` beside `createdEntries`, which is state that isn't on the
    entry it's about.
  - Rejected: resolving a value again from its text when it has a
    problem. The positions would be in text its author never saw.
- Rejected: allowing a `file:` `retrievalUri` because the code calling
  `with` is trusted.
- A schema found by its `$id` from a registry and by its path from
  browser is two documents, and `origin` maps the copy to its file.
  Rejected: one document for both, which needs a registry entry to be
  something browser reads, or browser's cache to know about registries.

## Combining registries

- A session sees one registry: the config's `concat` the call's.
  - Rejected: a session that looks in two registries, its index borrowing
    dialects from the other's, so only one side can use the other's
    dialects.
  - Rejected: no registry in the config, which makes every call pass its
    meta-schemas.
  - Rejected: lists of registries (`addRegistry`, `removeRegistry`, a
    `registries` option). Two schemas identified by the same URI are an
    error, so a list is one registry split up.
- Rejected: iteration without `concat`, and `concat` without iteration,
  which leaves no way to list a registry.
- Two entries found by the same URI are an error when it's looked up, not
  when they're added. A registry can't check that itself, because
  identity depends on the dialect, and it lets a language server have two
  files with the same `$id` for a moment.
- A problem that's one entry's, like a duplicate URI (`duplicate-id`, at
  the `$id`) or an entry that can't be identified, is a `SchemaError` on
  the entry with its `origin`, so a tool can show which file to fix.
  Rejected: a plain `Error`, which couldn't say where. A dialect that
  isn't defined yet stays an `Error` with `ERR_DIALECT_NOT_DEFINED`,
  because it isn't a problem in the entry.

## Identification

Identity depends on the dialect, so a registry can't index its own
entries. It's indexed for each set of definitions it's used with.

- Identifying uses `JSON.parse`, because a tree with positions is much
  slower (see the CLI's
  [Workspace registry](https://github.com/hyperjump-io/cli/blob/main/design/benchmarks/workspace-registry.md)
  benchmark).
- An entry whose dialect isn't defined waits in a list by dialect URI.
  Nothing is retrieved to identify it. Waiting entries are tried again
  once the rest is identified, and the definitions never change, so
  that's the last time. A waiting entry is found by its `retrievalUri`,
  and resolving it gets its dialect with `getDialect`, which can find the
  meta-schema anywhere.
- A session sees a dialect an entry defines exactly when it sees the
  entry, because the dialect comes from the entry's resolved document.

## Making sessions cheap

Creating a session costs nothing for a registry that's been used before,
and a registry one edit away from another is cheap to index.

- An entry never changes, and every way of making a registry from
  another carries the same entry objects. So what's derived from an entry
  (its identification and its resolved document) is cached for each set
  of definitions, unless it depends on the registry or the session.
- Nothing tracks open sessions: old registries, indexes, and sessions are
  garbage collected.
- The caches (`identifications`, `registryIndexes`, `sharedDocuments`)
  are module-level `WeakMap`s keyed by the definitions. They're memos of
  pure functions of values that never change, so they can't change a
  result the way a hidden input would. Rejected: keeping them on the
  definitions, which are plain and stateless (see
  [No global state](../../principles/no-global-state.md)), on a session,
  which wouldn't share them, or on the registry, which would need the
  same maps keyed by the definitions.
- Nothing cached can go stale, because the definitions never change.
  Rejected: definitions added later, like with `addKeyword`, which
  wouldn't change what's already cached.

## Known limitations

- Identification is synchronous and never retrieves, so a schema whose
  meta-schema is only retrievable is found by its `retrievalUri` but not
  by its `$id`.

- An entry with no identifier and no `retrievalUri` is never found and
  never reported by the registry. `with` can't refuse it, because whether
  a schema has an identifier depends on its dialect. The CLI and a
  language server lint each file, which reports its problem with its
  `origin`.
- `with` copies the entries and indexes the new registry, O(n). That's
  fast for a workspace. If it shows up in a profile, an index could build
  on its parent's.
- There's no way to list the URIs a registry's entries are identified by,
  for something like "go to schema". It would be a function of a config
  and a registry (`identify(config, registry)`). It's left until
  something needs it.
