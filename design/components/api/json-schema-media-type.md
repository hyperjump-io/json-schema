# JSON Schema as a media type

A session is a plain `Hyperjump` and the long-lived value is a
`HyperjumpConfig`: the definitions are on the JSON Schema media type
plugin, and registries are browser's.

Rejected: a `JsonSchema` concept with its own config type and a
`JsonSchemaHyperjump` subclass. Its `jsonSchema` property and a `fetch`
that answered from the registries were all it added, and retrieving a
schema needed that class. Any `Hyperjump` with the plugin can.

## Making a config

- `jsonSchemaConfig` adds no stack (see
  [Sharing the HTTP cache](#sharing-the-http-cache)) and no object with
  state, so the config is a plain value, spread to make another.
- The order of the media types can't be wrong, and the simple path doesn't
  mention them. Rejected: `{ mediaTypes: jsonSchemaMediaTypes({ dialects
  }) }`, which made the first thing a user writes about media type
  plugins, with JRef put after them by hand.
- It's named for what it returns, like `validator`. Rejected:
  `configureJsonSchema`, which sounds like an action.
- Rejected: exporting `jsonSchemaMediaTypes` for an application with a
  browser config. It writes `jsonSchemaConfig({ ...browserConfig,
  dialects })`, so there's one way to make a config.

## Definitions on the plugin

- `defaultDialects` is in the config, not the definitions, like
  `allowRetrieval`, so a session can replace it (see
  [Default dialects](../dialects/default-dialects.md)).
- Code finds the definitions with `definitionsOf(config)`, so a plugin's
  `parse` only needs the session for what browser gives it: retrieving a
  meta-schema, and `session.state`.
- Operations take the config and make a session for each call. Rejected:
  operations taking only a session, which makes session lifetime every
  user's problem, even for one validation (see
  [Validation API](../validation-api/README.md)).

### Sharing the HTTP cache

Calls share an HTTP cache only when the config's `stack` has one, which
`jsonSchemaConfig`'s `httpCache` option adds.

- Writing the stack out would mean knowing browser's layers. It's still
  the application's choice, so the default has none. Bundles have
  browser's stub, about 0.3 kB.
- The docs show it on the retrieval page, not in the simple path.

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

A config's `registry` is browser's, asked before `allowRetrieval` and the
stack, because a document the application gives the session doesn't have
to be allowed. Browser doesn't know what an `$id` is, or that a parse can
be shared, so `SchemaRegistry` (see [Registries](../registries/README.md))
does the rest: finding a schema by its `$id`, combining registries,
resolving an entry once for every session, explaining a miss, and keeping
an entry's `origin`.

- A redirect to a registered URL is retrieved: the registry only answers
  what the session asks for. Rejected: answering a redirect's URL, which
  would make an entry that's a redirect an alias. It can be added if
  something needs it.

### Explaining a miss

`get` throws for a URL that's probably an entry that's waiting for a
dialect or can't be identified, and nothing is retrieved.

- A schema also retrievable at its `$id` isn't retrieved instead of the
  copy the application said it has.
- Guessing without the dialect is only wrong for a draft-04 schema with
  only `$id`, an entry that can't be used anyway.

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

`annotation` takes the config, not a session: the session an operation
used is gone by then (see
[Annotations](../validation-api/annotations.md)).

## Names and media types

- JSON-or-schema reads JSON that isn't a schema too, so browser's JSON
  plugin isn't needed. Rejected: JRef in `jsonSchemaMediaTypes`. A schema
  doesn't need it.
- A lint session is `file.data.jsonSchemaSession`. Rejected:
  `file.data.session`, which could be another unified plugin's.
