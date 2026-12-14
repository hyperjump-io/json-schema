# The API as functions

Everything is a function, not a method, so bundles only have what's
imported (see [Bundle size](../../benchmarks/bundle-size.md)). Methods on
a class can't be tree-shaken, so a bundle that only validates would have
bundling, linting, and every output format.

- A third party's operation is written like ours, against the same public
  API (see [Public API](public-api.md)), without subclassing. One that
  isn't about JSON Schema, like bundling JRef, can take a `Hyperjump`, so
  one for several media types doesn't need a class hierarchy.
- The simple path is a config with a dialect, then validate. A schema can
  be a value, so a registry is only needed for schemas that reference
  each other.

## The definitions

Code reads the definition tables on the config (see
[JSON Schema as a media type](json-schema-media-type.md) and
[One way to do each thing](../../principles/one-way.md)).

Known limitations:

- `dialects` and `vocabularies` are by `Id`, so a URI from a schema has to
  be normalized to find one. The library's own code has an `Id` there.
  Outside it, `getDialect(session, uri)` normalizes.

## Rejected

- Mixins, a `Hyperjump` built up with `.use(validation)` and so on. The
  types are hard (each `use` adds to the type, and declaration merging
  would add every method to every instance), and features share state, so
  they depend on each other, like two that both wrap `get` (see
  [Nothing has to happen in a particular order](../../principles/any-order.md)).
- A default instance from each dialect's entry point
  (`import { validate } from "@hyperjump/json-schema/v1"`). It's shared
  mutable state: two libraries using it would see each other's
  definitions and registries (see
  [No global state](../../principles/no-global-state.md)). The simple path
  costs one more line instead.
- Keeping the methods as shortcuts. Every operation would have two
  spellings, and the class would import every operation.
