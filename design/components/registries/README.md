# Registries (`SchemaRegistry`)

A registry holds schemas that aren't retrieved from a URI. It's separate
from the config so several configs and sessions can share one. A registry
never changes: `with` and `without` return a new one, so the registry a
session sees is a snapshot.

```ts
class SchemaRegistry<S = ReadonlyJson> {
  constructor(entries?: Iterable<{ schema: S | string; retrievalUri?: string; dialectUri?: string }>);
  with(schema: S | string, options?: { retrievalUri?: string; dialectUri?: string }): SchemaRegistry<S>;
  without(retrievalUri: string): SchemaRegistry<S>;
  concat<T>(...registries: SchemaRegistry<T>[]): SchemaRegistry<S | T>;
  [Symbol.iterator](): Iterator<SchemaRegistryEntry>;
}
```

`S` is the type of the schemas it takes, like `V1Schema` (see
[Schema types](../schema-types.md)). The code is in `src/registry/`.

- Entries are in a private field, and the modules that index a registry
  iterate it, which gives the same entry objects, so what's cached from
  them is shared. Rejected: a module-level `WeakMap` of each registry's
  entries, a private field kept outside the registry. `createdEntries`, a
  `WeakSet`, tells an entry a registry made, which can be shared, from an
  object that only looks like one, which has to be checked.

## Answering a session

A `SchemaRegistry` is a config's `registry`, which browser asks before
`allowRetrieval` and the stack (see
[A registry in browser](../api/json-schema-media-type.md#a-registry-in-browser-identification-here)).
So `allowRetrieval` doesn't apply to it. A registry is keyed by IRI, so
`get` works out the `Id` of the URL.

- It answers with a `DocumentResponse`, which has the resolved document,
  so an entry is resolved once for every session that can share it (see
  [Making sessions cheap](cheap-sessions.md)), and its `origin` is on the
  document. It works because browser gives a plugin the response `fetch`
  returned, not a copy. Rejected: responses with the entry's text, which
  each session would resolve again.
- Rejected: a layer on the stack. Every URI a registry's schemas are
  found by would have to be allowed, all of them identified when a
  session is created, and parsed again for each session.
- A miss is explained only if an entry is probably the one asked for, so
  a typo in a `$ref` isn't blamed on a registry (see
  [Explaining a miss](../api/json-schema-media-type.md#explaining-a-miss)).

## Entries

- A schema is identified by its `$id` (`id` in draft-04) resolved against
  `retrievalUri`, or by `retrievalUri` if it has none (see
  [Identification](identification.md)). Only the root resource is
  indexed. Embedded resources are only found from their document.
- A schema is also found by its `retrievalUri`, as a retrieved one is by
  where it was retrieved from. The JSON-Schema-Test-Suite and a language
  server's references by relative path need it. Its `$id` is still its
  canonical URI.
- `without` takes the `retrievalUri`, so a schema added without one can't
  be removed. Removing one that isn't there returns the same registry.
  Adding one that's already there throws, so an edit is `without` then
  `with`.
- A schema is kept as JSON text. A value is stringified when it's added,
  so changing it later doesn't change the registry or what's cached, and
  a value with a cycle throws then. Rejected: keeping the value, which a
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
- Neither `retrievalUri` nor `$id` can be a `file:` URI. A schema in a
  file is retrieved from the file. Rejected: allowing a `file:`
  `retrievalUri` because the code calling `with` is trusted.
- An entry's `origin`, like a file's path, is never used to find it. It's
  on the entry's document and every problem in it, so a tool can show
  them where they are. A schema found by its `$id` from a registry and by
  its path from browser is two documents, and `origin` maps the copy to
  its file. Rejected: one document for both, which needs a registry entry
  to be something browser reads, or browser's cache to know about
  registries.

## Combining registries

- A session sees one registry: the config's, for schemas every call sees
  like custom meta-schemas, `concat` the call's. So a schema in either can
  use a dialect the other defines. The combined registry is new for each
  call, so its index is made again from cached identifications.
  - Rejected: a session that looks in two registries, its index borrowing
    dialects from the other's, so only one side can use the other's
    dialects.
  - Rejected: no registry in the config, which makes every call pass its
    meta-schemas.
  - Rejected: lists of registries (`addRegistry`, `removeRegistry`, a
    `registries` option). Two schemas identified by the same URI are an
    error, so a list is one registry split up.
- `concat` shares entries, so what's cached carries over, and an entry
  two registries share is in the result once. Two different entries with
  the same `retrievalUri` throw, like `with`. Iterating gives the entries,
  with schemas as JSON text, so a tool can list or filter them and pass
  them to the constructor. Rejected: iteration without `concat`, and
  `concat` without iteration, which leaves no way to list a registry.
- Lookup order is: embedded resources, the registry, then browser. Two
  entries found by the same URI are an error when it's looked up, so a
  call's registry can't replace a schema in the config's. A registry
  can't check that itself, because identity depends on the dialect, and
  it lets a language server have two files with the same `$id` for a
  moment. An embedded resource can have another schema's URI. It's only
  found from its document, and what combines the two checks that they're
  identical (see [Schema AST](../../specs/schema-ast.md)).
- A problem that's one entry's, like a duplicate URI (`duplicate-id`, at
  the `$id`) or an entry that can't be identified, is a `SchemaError` on
  the entry with its `origin`, so a tool can show which file to fix.
  Rejected: a plain `Error`, which couldn't say where. A dialect that
  isn't defined yet stays an `Error` with `ERR_DIALECT_NOT_DEFINED`,
  because it isn't a problem in the entry.

## Known limitations

- An entry with no identifier and no `retrievalUri` is never found and
  never reported. `with` can't refuse it, because whether a schema has an
  identifier depends on its dialect.
- `with` copies the entries and indexes the new registry, O(n). That's
  fast for a workspace. If it shows up in a profile, an index could build
  on its parent's.
- There's no way to list the URIs a registry's entries are identified by,
  for something like "go to schema". It would be a function of a config
  and a registry (`identify(config, registry)`). It's left until
  something needs it.

## Contents

- [Identification](identification.md)
- [Making sessions cheap](cheap-sessions.md)
