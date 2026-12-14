# The API as functions

Everything is a function, not a method, so bundles only have what's
imported (see [Bundle size](../../benchmarks/bundle-size.md)).

A config decides how schemas are read: browser's, with the JSON Schema
media types, which carry the definitions, and a `registry` (see
[JSON Schema as a media type](json-schema-media-type.md)). Every operation,
like validating, bundling, and linting, takes the config and starts a
session of its own. A session is a `Hyperjump`, and browsing is functions
of it (see [Sessions](../sessions/README.md)).

```js
const config = jsonSchemaConfig({ dialects: [v1Dialect] });

await validate(config, schema, data);

const registry = new SchemaRegistry().with(addressSchema).with(personSchema);
const isPerson = await validator(config, "https://example.com/person", { registry, output: BASIC });
```

- Methods on a class can't be tree-shaken, so a bundle that only
  validates would have bundling, linting, and every output format.
- A third party's operation is written like ours, against the same public
  API (see [Public API](public-api.md)), without subclassing. One that
  isn't about JSON Schema, like bundling JRef, can take a `Hyperjump`, so
  one for several media types doesn't need a class hierarchy.
- The simple path is a config with a dialect, then validate. A schema can
  be a value, so a registry is only needed for schemas that reference
  each other.

## The definitions

The `definitions` are frozen tables by URI: `keywords`, `formats`,
`dialects`, and `vocabularies`. They have no prototype, so a URI like
`constructor` isn't found in them.

- Code reads the tables. Where a missing definition is an error, like
  compiling, restoring, and resolving, `keywordOf` and `formatOf`
  (`src/definition-of.js`) throw it. `lowerKeywords` takes the keywords,
  not a function that finds one.
- `jsonSchemaConfig`'s type is a generic function (see
  [Schema types](../schema-types.md)).
- Rejected: `has` and `get` methods for each kind of definition, or
  functions of the config like `getKeyword(config, uri)`. They'd be
  lookups in the tables, and the functions would be the methods moved.
- Rejected: a second way to make a session, like `session()`. A session
  is `new Hyperjump(config)`.

Known limitations:

- `dialects` and `vocabularies` are by `Id`, so a URI from a schema has to
  be normalized to find one. The library's own code has an `Id` there.
  Outside it, `getDialect(session, uri)` normalizes.

## Rejected

- Mixins, a `Hyperjump` built up with `.use(validation)` and so on. The
  types are hard (each `use` adds to the type, and declaration merging
  would add every method to every instance), and features share state, so
  they depend on each other and on the order they're added, like two that
  both wrap `get`. Registering definitions doesn't depend on order, and
  that's what's in the config.
- A default instance from each dialect's entry point
  (`import { validate } from "@hyperjump/json-schema/v1"`). It's shared
  mutable state: two libraries using it would see each other's
  definitions and registries (see
  [No global state](../../principles/no-global-state.md)). The simple path
  costs one more line instead.
- Keeping the methods as shortcuts. Every operation would have two
  spellings, and the class would import every operation.

## Contents

- [Public API](public-api.md): what third parties can build on
- [JSON Schema as a media type](json-schema-media-type.md): the
  definitions on the media type plugin, and registries in browser

How the parts work is in their components:

- [Validation API](../validation-api/README.md): the operations, their
  options, contexts, and schemas passed as values
- [Dialects](../dialects/README.md) and
  [Built-in dialects](../built-in-dialects/README.md)
- [Schema types](../schema-types.md)
- [Registries](../registries/README.md)
- [Output formats](../kernel/output-formats.md)
