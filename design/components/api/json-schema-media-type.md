# JSON Schema as a media type

Browser already models a kind of document: a session is a `Hyperjump`, its
config is a plain value, and a media type plugin reads one kind of
document. JSON Schema adds config: dialects, keywords, formats,
vocabularies, `validateFormats`, `defaultDialects`, and a registry. The
definitions are on the JSON Schema media type plugin and registries are in
browser, so a session is a plain `Hyperjump` and the long-lived value is a
`HyperjumpConfig`.

```js
const config = jsonSchemaConfig({ dialects: [v1Dialect] });
const session = new Hyperjump({ ...config, registry });
```

Rejected: a `JsonSchema` concept with its own config type and a
`JsonSchemaHyperjump` subclass. Its `jsonSchema` property and a `fetch`
that answered from the registries were all it added, and retrieving a
schema needed that class. Any `Hyperjump` with the plugin can.

## Making a config

`jsonSchemaConfig(options)` (`src/json-schema.js`) returns browser's
config options with `mediaTypes` set to the JSON Schema media types
(`jsonSchemaMediaTypes`, not exported) followed by the options'
`mediaTypes`.

- It adds no stack (see
  [Sharing the HTTP cache](#sharing-the-http-cache)) and no object with
  state, so the config is a plain value, spread to make another.
- The order of the media types can't be wrong, and the simple path doesn't
  mention them. Rejected: `{ mediaTypes: jsonSchemaMediaTypes({ dialects
  }) }`, which made the first thing a user writes about media type
  plugins, with JRef put after them by hand.
- Its type infers the schema type from the dialects and the other media
  types from `mediaTypes`.
- It's named for what it returns, like `validator`. Rejected:
  `configureJsonSchema`, which sounds like an action.
- Rejected: exporting `jsonSchemaMediaTypes` for an application with a
  browser config. It writes `jsonSchemaConfig({ ...browserConfig,
  dialects })`, so there's one way to make a config.

## Definitions on the plugin

- `jsonSchemaMediaTypes` builds the definition tables once and returns
  the schema plugin, whose `definitions` has the tables and
  `validateFormats`, and the JSON-or-schema plugin, frozen.
  `defaultDialects` is in the config, like `allowRetrieval`, so a session
  can replace it (see [Default dialects](../dialects/default-dialects.md)).
- Code finds the definitions with `definitionsOf(config)`
  (`src/definition-of.js`), so a plugin's `parse` only needs the session
  for what browser gives it: retrieving a meta-schema, and
  `session.state`. A config without them is a `TypeError`.
- Operations take the config and make a session for each call
  (`src/operations/call-session.js`), with the call's `allowRetrieval`
  and the config's registry `concat` the call's. Rejected: operations
  taking only a session, which makes session lifetime every user's
  problem, even for one validation (see
  [Validation API](../validation-api/README.md)).
- What's cached across sessions is keyed by the definitions (see
  [Making sessions cheap](../registries/cheap-sessions.md)).
- A type-only property, `[schemaType]`, on the schema plugin carries the
  schema type `S`, because nothing at runtime has to.

### Sharing the HTTP cache

As in browser, calls share an HTTP cache when the config has a `stack`
with one, and there's none by default. `jsonSchemaConfig`'s `httpCache`
option is a cache store (`MemoryCacheStore`, `FileCacheStore`, or the
application's own). It goes on the options' `stack` or browser's default
stack, so every call and session made with the config shares it.

- Writing the stack out would mean knowing browser's layers. It's still
  the application's choice, so the default has none. In a web browser it
  throws, because the browser caches responses itself. Bundles have
  browser's stub, about 0.3 kB.
- Without one, a remote schema is retrieved again for each compile, with
  the same results. Only `http:` and `https:` are cached, so it matters
  for a service that compiles remote schemas for each request. The docs
  show it on the retrieval page, not in the simple path. The CLI uses one.

Rejected:

- `httpCache: true` for one in memory, which hides that there's a choice
  of where, and browser's `HttpCacheOptions`, whose other options, like
  `shared`, are rare enough to put the cache on the `stack` for.
- A default stack with an HTTP cache in Node.js that every session from a
  config shares. It decides for the application that its sessions belong
  together, which browser leaves to whoever builds the stack (see
  browser's `design/principles/state-lifetimes.md`).
- One default stack for every session without one. Unrelated sessions
  would share the scheduler's limits and whatever else the stack keeps,
  and it's module state (see
  [No global state](../../principles/no-global-state.md)).
- `jsonSchemaMediaTypes` returning a stack with the plugins. A media type
  plugin doesn't decide how things are retrieved, and two would each
  bring one.
- A function that makes the whole config with the stack. A plain object
  holds a configuration already.

## A registry in browser, identification here

A config's `registry` is browser's. `Hyperjump`'s `fetch` asks it before
`allowRetrieval` and the stack: `get(url, ctx)` returns a response, or
nothing to go on. A document the application gives the session doesn't
have to be allowed. Its answers are in traces with `source: "registry"`.
A redirect to a registered URL is retrieved: the registry only answers
what the session asks for.

`SchemaRegistry` (see [Registries](../registries/README.md)) is a registry
browser can ask. Browser doesn't know what an `$id` is, or that a parse
can be shared, so the rest is here: finding a schema by its `$id`,
combining the config's registry with the call's, resolving an entry once
for every session, adding a schema given as a value, explaining a miss,
and keeping an entry's `origin`.

- An operation adds a schema given as a value to the call's registry
  (`registry.with(value, { retrievalUri: "urn:uuid:…" })`), and checks
  that no other schema in it has the value's `$id`, with the index's
  usual error. An application combines registries the same way:
  `new Hyperjump({ ...config, registry: config.registry.concat(mine) })`.
- Rejected: answering a redirect's URL, which would make an entry that's
  a redirect an alias. It can be added if something needs it.

### Explaining a miss

An entry can be in a registry and not found by its `$id`: it's waiting
for a dialect nothing defines, or it can't be identified (not JSON, an
invalid or `file:` `$id`). `get` explains only a URL that's probably one
of those: its root's `$id` or `id` resolved against its `retrievalUri`.
Then `get` throws the entry's problem and nothing is retrieved:

> 'https://example.com/person' is in the registry, but it can't be
> identified until the 'https://example.com/my-dialect' dialect is
> defined.

- An unrelated miss keeps its own error.
- A schema also retrievable at its `$id` isn't retrieved instead of the
  copy the application said it has.
- Guessing without the dialect is only wrong for a draft-04 schema with
  only `$id`, an entry that can't be used anyway.
- An entry with no usable identifier and no `retrievalUri` isn't
  explained: nothing can find it. The CLI and a language server lint each
  file and report its problem with its `origin`.

Rejected:

- Browser identifying entries, with a plugin hook
  (`identify(text, registryDialects)`) and the loop over entries waiting
  for another entry's dialect. It puts JSON Schema's dependencies between
  documents in browser (see
  [Browser stays generic](../../principles/browser-stays-generic.md)).
- A registry that's a layer on the stack. What a layer answers has to be
  allowed, so every registered URL would be, a schema added to a session
  later couldn't be, and every session would parse the registry again.
  An application's own layer can answer the documents it has.
- A registry that's a value of entries by URL, which browser only looks
  up. Every session would need its registry identified first
  (`toBrowserRegistry(config, schemaRegistry)`). A `SchemaRegistry` works
  with any config as it is.
- The session's `fetch` throwing an `AggregateError` of a failed
  retrieval and the registry's unidentified entries. It can't know which
  was asked for, so even a typo in a `$ref` gets the registry's message.
- `registry.explainMiss(url)`, for browser to add to a failed retrieval's
  error. `get` throwing does it already.
- Catching retrieval errors in `get` and the operations. It misses a
  user's own retrieval and explains every miss.

## `annotation`

`annotation(config, node, keyword, dialectUri?)` looks the name up in the
plugin's dialects, v1 by default, and reads a dialect a meta-schema
defines by keyword URI. It takes the config, not a session: the session
an operation used is gone by then.

## Names and media types

- The factory is `jsonSchemaMediaTypes` because what it returns replaces
  browser's `defaultMediaTypes`. Rejected: `jsonSchema(…)`, which doesn't
  say it's a list of media types, and exporting the two plugins on their
  own, because each has its definitions.
- JSON-or-schema reads JSON that isn't a schema too, so browser's JSON
  plugin isn't needed. Rejected: JRef in `jsonSchemaMediaTypes`. A schema
  doesn't need it, and `jsonSchemaConfig`'s `mediaTypes` go after the
  factory's plugins, so the order can't be wrong.
- A lint session is `file.data.jsonSchemaSession`. Rejected:
  `file.data.session`, which could be another unified plugin's.
