# Schema types (`SchemaOf`, `KeywordValue`)

A schema written in TypeScript is checked against a type for its dialect,
so a misspelled keyword or a wrongly typed value is an error as it's
written. Custom keywords are part of the type.

- **A keyword's value type comes from its definition.**
  `Keyword<V, Sh, S>` has its shape's type (`Sh`) and `lower`'s value
  (`V`). `KeywordValue<K, S>` walks a literal `Sh` alongside `V`: schemas
  are `S`, references are strings, and `"data"` is the matching part of
  `V`, deeply readonly. A non-literal shape, or `V` of `any`, gives
  `unknown` or `Json`. Definitions are annotated with their shapes
  (`@type Keyword<number, "data">`), and a custom keyword keeps its shape
  with `satisfies Keyword<V>`.
- **The schema type is passed in,** because a keyword doesn't know its
  dialect. That's how a custom keyword's subschemas are schemas of its
  dialect without higher-kinded types.
- **An alternative only gets the JSON types the others don't take,**
  because the resolver picks one by JSON type. Without it, `itemPattern`'s
  recursive type expanded forever.
- **`SchemaOf<K, Uri, U>`** maps keyword names to their types. `$schema`
  is `Uri`, with or without an empty fragment. When unknown keywords are
  errors, only `x-` names can be added. Otherwise any name can, as those
  dialects allow, but known keywords are still checked.
- **Built-in dialects declare their types,** a pair each (`V1Keywords`,
  `V1Schema<Extension>`), in their `index.d.ts`, because definitions
  aren't public. `tsc` checks `dialect.js` against them, and each
  `schema-type.test-d.ts` checks schemas that should and shouldn't fit.
  Vitest doesn't run those.
- **A union of dialects is told apart by `$schema`.** A schema without
  one fits any, so with an open dialect in the union, a misspelling fits
  that one.
- **A config has its dialects' schema types.** `jsonSchemaConfig` gives a
  `SchemaMediaType<S>` with the union of its `DialectConfig`s' types
  (`AnySchema` without dialects), carried in a type-only property
  (`[schemaType]`), and operations infer `S` from it in `mediaTypes`. A
  keyword named by URI has no type. `extendDialect` returns
  `DialectConfig<K & E, …>`. A session is a `Hyperjump<C>`, so its media
  types type what it finds (see [Sessions](sessions/README.md)).
- **A schema given to an operation as a value is checked** against the
  config's `S` (`NoInfer<SchemaSource<S>>`). A URI isn't checked.
  Rejected: a type argument on each call (`validate<V1Schema>(…)`),
  which leaves the simple path unchecked.
- **`jsonSchemaConfig` is a generic function.** Rejected: a class,
  because a class can't infer its type parameter as a type computed from
  its constructor's argument. `S` isn't in any member's parameters, so a
  `JsonSchemaConfig<V1Schema>` is assignable to a `JsonSchemaConfig`.
- **What it took in TypeScript 6.** The dialects' type parameter is
  `const`, so shapes stay literal. Its constraint uses
  `Keyword<any, Shape, any>`, because `Keyword<any, any, any>` gives
  `shape` no contextual type. It has no default, or TypeScript picks the
  default when a dialect has a function with untyped parameters.
  `NoInfer` wraps the whole `SchemaSource<S>`: `string | NoInfer<S>`
  rejected schemas that fit `S`.
- **A registry has the type of the schemas it takes**
  (`SchemaRegistry<S = ReadonlyJson>`), kept by `with` and `without`, and
  `concat` returns a union. The constructor's entries don't infer `S`, or
  a registry would only take schemas like them. Where one is given, it's
  `SchemaRegistry<any>`, because `SchemaRegistry<V1Schema>` and
  `SchemaRegistry<Json>` aren't assignable to each other.
- **A registry is typed where it's made**
  (`new SchemaRegistry<V1Schema>()`), because the config gets one already
  made. `SchemaTypeOf<C>` gets a config's `S` for it. Rejected: checking
  where it's used, which needs a type that accumulates every schema added
  and reports at the call instead of the schema; and
  `registryFor(config)`, which does nothing at runtime and is a second
  way to make one.
- **What's only read is `ReadonlyJson`**: registry schemas, instances,
  `restore`'s input, and what formats, `InstanceOps.value`, and plugins'
  `value()` get, since that's the caller's instance. `Json` is assignable
  to it, so nothing breaks. What's returned, like `serialize()` and
  `bundle()`, stays `Json`: the caller owns it.

## Rejected

- **Declaration merging** (a global interface of keyword types or
  dialects). Types would be global state (see
  [No global state](../principles/no-global-state.md)), so two parts of
  an application couldn't extend v1 differently, and a property can't be
  extended per dialect.
- **`extendDialect` changing the instance's type.** A mutation can't
  change a type, and `asserts this is` is fragile.
- **A type-only description of each keyword** (`{ shape, data }`).
  Simpler, but every custom keyword would declare it besides its
  definition, and nothing would check they agree.
- **Choosing a registry schema's type by its `$schema`.** It needs a
  global map of dialect URIs to types, and a v1 schema with a custom
  keyword would be an error unless the map knew it.
- **A type argument on each `with`.** `satisfies` does that, and a
  registry usually holds one dialect.
- **A hand-written schema type per dialect.** Custom keywords couldn't
  be added, and nothing checked it against the keywords.

## Known limitations

- What a keyword's `check` reports, like a negative `minLength`, isn't in
  the type.
- `format` is any string, because whether formats validate is
  configuration.
- The whole schema is one dialect, so an embedded resource with another
  `$schema` doesn't fit.
- In draft-04–07, `$ref`'s siblings are ignored, but the type checks them.
- `"data"` types are only as precise as `V`, so a keyword with no `lower`
  still needs one for its value type.
- JSDoc can't declare a recursive union, so `itemPattern.js` types its
  rules loosely. The precise type is in `v1/index.d.ts`.
- A dialect built from a meta-schema's `$vocabulary` has no type unless
  someone writes its keyword map.
- A keyword written inside the config with untyped function parameters
  makes them implicitly `any`. Declare it first, with
  `satisfies Keyword`.
- A dialect declared as a variable needs `satisfies DialectConfig`, or
  `unknownKeywords` widens to `string`.
