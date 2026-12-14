# Making sessions cheap

Creating a session costs nothing for a registry that's been used before,
and a registry one edit away from another is cheap to index.

- An entry never changes, and every way of making a registry from
  another carries the same entry objects. What's derived from an entry
  (its identification and, lazily, its resolved document) is cached for
  each set of definitions and shared by every registry and session. An
  identification that used another entry's dialect isn't cached, because
  it depends on the registry. A resolved document is only shared if every
  resource in it uses a dialect in the definitions.
- A registry's index is built the first time a session uses it and
  cached by registry, so sessions with the same registry share it. A
  registry from `with` or `without` gets a new index, which only
  identifies the new entry.
- Nothing tracks open sessions: old registries, indexes, and sessions are
  garbage collected.
- The caches (`identifications`, `registryIndexes`, `sharedDocuments`)
  are module-level `WeakMap`s keyed by the definitions. They're memos of
  pure functions of values that never change, so they can't change a
  result the way a hidden input would. Rejected: keeping them on the
  definitions, which are plain and stateless (see
  [No global state](../../principles/no-global-state.md)), on a session,
  which wouldn't share them, or on the registry or the `JsonSchema`,
  which would need the same maps keyed by the other.
- Nothing cached can go stale, because the definitions never change.
  Rejected: definitions added later, like with `addKeyword`, which
  wouldn't change what's already cached.
