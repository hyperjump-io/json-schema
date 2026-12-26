# Loading schemas

Every schema is identified by a URI, and you validate with a schema by
giving its URI to a function like `validator`. This page is about where the
schema behind that URI comes from: a registry you fill yourself, a file, or
an HTTP server. If you have the schema as a value, you can also pass it
directly. See [Validating](validating.md).

When a schema is needed, it's looked for in this order:

1. A schema embedded in the same document. This applies to a reference
   from inside that document.
2. The registry you pass to the call, and the
   [config's](#schemas-for-every-call).
3. Retrieval by its URI. This works for `file:`, `http:`, and `https:` URIs
   that [`allowRetrieval`](retrieval.md) allows.

## Registries

A `SchemaRegistry` holds schemas you already have, like ones bundled with
your application or stored in a database, and finds each one by its
`$id`. Its type parameter is the type of schema it accepts, so each schema
is checked as you write it.

```typescript
import { SchemaRegistry } from "@hyperjump/json-schema";
import type { Draft202012Schema } from "@hyperjump/json-schema/draft-2020-12";

const registry = new SchemaRegistry<Draft202012Schema>()
  .with({
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: "https://example.com/person",
    type: "object",
    properties: {
      address: { $ref: "/address" }
    }
  })
  .with({
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: "https://example.com/address",
    type: "object"
  });

const isPerson = await validator(config, "https://example.com/person", { registry });
```

Pass the registry to `validator`, `lint`, or any other function that needs
its schemas. A call only sees the registry you pass it and the
[config's](#schemas-for-every-call), so pass the same one to each call that
needs it. A registry without a type parameter accepts any JSON. For
registries with more than one dialect, see
[Schema types](schema-types.md#in-a-registry).

References between schemas in a registry work like references anywhere
else: `/address` resolves against `https://example.com/person`.

Each schema needs a URI of its own. You can add two schemas with the same
`$id`, but looking up that URI throws a `SchemaError` with a `duplicate-id`
problem for each of them.

### JSON text or a value

A schema can be a JavaScript value or JSON text. If you have the text, such
as a file you read yourself, pass that, so any problem with the schema is
reported with its line and column. Text isn't type-checked, though,
because its type is `string`.

A value is copied when it's added, so changing it afterward doesn't change
the registry. Adding a value that can't be JSON, like one with a cycle,
throws a `TypeError`.

```typescript
const text = await readFile("./person.schema.json", "utf8");
const registry = new SchemaRegistry().with(text);
```

Only a registry takes text. Functions like `validate` and `validator` treat a
string as a URI, so passing them JSON text throws a `TypeError`. Add the text
to a registry, or pass the value from `JSON.parse`.

### Schemas without `$id`

A schema without an `$id` needs a `retrievalUri` so it can be found, and
that URI is also the base URI for a relative `$id`. To give a schema
without `$schema` its dialect, use `dialectUri`. Neither option can be a
`file:` URL, because a schema in a file is loaded from the file.

```typescript
const registry = new SchemaRegistry<Draft202012Schema>().with({ type: "string" }, {
  retrievalUri: "https://example.com/name",
  dialectUri: "https://json-schema.org/draft/2020-12/schema"
});
```

### Where a schema came from

`origin` says where a schema came from, like the path of the file you read
it from. It isn't used to find the schema. Instead, the schema's document
has it, and so does every problem found in the schema, which lets you show
each problem where it is.

```typescript
const registry = new SchemaRegistry().with(text, { origin: "schemas/person.schema.json" });
```

### Changing a registry

A registry never changes: `with` and `without` return a new registry, so
a session that's already using one keeps seeing what it saw when it
started.

```typescript
const withoutName = registry.without("https://example.com/name");
```

`without` removes a schema by the `retrievalUri` it was added with, so a
schema added without one can't be removed.

### Schemas for every call

Some schemas belong everywhere, like a
[custom meta-schema](dialects.md#custom-meta-schemas) that defines a
dialect your schemas use. Put those in the config's `registry`, and every
call and session can find them.

```typescript
const metaSchemas = new SchemaRegistry().with(myMetaSchema);

const config = jsonSchemaConfig({
  dialects: [draft202012Dialect],
  registry: metaSchemas
});
```

A call sees its own registry and the config's as one registry, so a
schema in either can use a dialect whose meta-schema is in the other. If
both have a schema with the same URI, that's an error, so a call's
registry can't replace a schema in the config's. Two schemas with the same
`$id` are a `SchemaError` when that URI is looked up. It has a
`duplicate-id` problem for each schema, with the schema's `origin`. Two
different schemas added with the same `retrievalUri` are an `Error` as soon
as you make the call.

Keep schemas that change in the registries you pass to calls, so you can
make the config once.

### Combining registries

`concat` makes one registry from several, so you can combine your
application's schemas with generated ones, for example. The schemas are
shared, not copied. Two different schemas with the same `retrievalUri`
throw.

```typescript
const isPerson = await validator(config, "https://example.com/person", {
  registry: registry.concat(generated)
});
```

A registry is iterable, so you can list what's in it or make a new
registry from some of its schemas. Each schema comes out as JSON text,
even if it was added as a value.

```typescript
const fromFiles = new SchemaRegistry([...registry].filter((entry) => entry.origin?.startsWith("schemas/")));
```

## Files

To use a schema in a file, give its `file:` URL. A relative URL is resolved
against the working directory.

```typescript
const isPerson = await validator(config, "./schemas/person.schema.json");
```

References in the schema are resolved relative to its file, so a `$ref` of
`./address.schema.json` finds the file next to it.

A reference, an `$id`, or a `$schema` can't be a `file:` URL, because it
would only work on your machine. That means a custom meta-schema in a file
needs an `$id`, and it's found by that `$id` from a
[registry](#registries). A schema that's embedded in a file can have a relative
`$id`, which is resolved against the file, but the root of a file can't.

A `.json` file is a schema if its `$schema` is a dialect, like
`https://json-schema.org/draft/2020-12/schema`, no matter what it's named.
Without `$schema`, a file needs its dialect from the config's
[`defaultDialects`](dialects.md#schemas-without-schema), which makes any
`.json` file it matches a schema. If `defaultDialects` doesn't match it, a
file whose name ends with `.schema.json` is an invalid schema, because it
has no dialect. Any other file is plain JSON, and referencing it is an
error.

Files aren't available in browsers. Elsewhere, only files in the working
directory can be retrieved by default. See
[Controlling retrieval](retrieval.md) to allow more or less.

## HTTP

A schema at an `http:` or `https:` URL is retrieved if `allowRetrieval`
allows it, and by default nothing on the network is allowed.

If you expect to retrieve schemas over HTTP, give the config an HTTP cache
too, with `httpCache`. Each call has a session of its own, so without one,
every call retrieves its schemas again, even the same ones. With one, a
schema is retrieved again only when its caching headers say it's stale.
Make the config once, so every call shares its cache. Within a call, a
schema is only retrieved once, however many references lead to it.

```typescript
import { MemoryCacheStore } from "@hyperjump/browser";

const config = jsonSchemaConfig({
  dialects: [draft202012Dialect],
  allowRetrieval: ["./", "https://schemas.example.com/"],
  httpCache: new MemoryCacheStore()
});

const uri = "https://schemas.example.com/person";
const isPerson = await validator(config, uri);
```

The store is where the cache keeps responses. `MemoryCacheStore` keeps them
for as long as the process runs, and `FileCacheStore` keeps them on disk.
In a browser, leave `httpCache` out, because the browser caches responses
itself. See [Retrieving less](retrieval.md#retrieving-less).

The response must be `application/schema+json`, or `application/json` with
a `$schema` that's a dialect. An `application/json` response without
`$schema` is a schema if
[`defaultDialects`](dialects.md#schemas-without-schema) matches its URL.

To send credentials, see
[Controlling retrieval](retrieval.md#sending-credentials).

## When a schema can't be loaded

`validator` throws when it can't find a schema or can't use the one it finds.
A schema with problems is a `SchemaError`, which lists them. See
[Invalid schemas](invalid-schemas.md). For most other errors, the error's
`cause.code` says what went wrong:

- **Retrieving it failed.** The error is from `@hyperjump/browser`, and its
  `url` is the URL that failed. The code is `"ERR_RETRIEVAL_NOT_ALLOWED"`
  when `allowRetrieval` doesn't allow the URL and `"ENOENT"` when a file
  doesn't exist. A response that isn't a success, like a `404`, is
  `"ERR_HTTP_STATUS"`, with the status as `cause.status`. See
  [browser's errors](https://github.com/hyperjump-io/browser/blob/main/website/errors.md)
  for the rest.
- **It isn't a schema.** The code is `"ERR_NOT_A_SCHEMA"` when what's found
  is something else, like a JSON document that isn't a schema, or a
  reference to `#/required`.
- **It always applies itself to the same value**, like `{ "$ref": "#" }`, so
  validating with it would never end. The code is
  `"ERR_SCHEMA_APPLIES_ITSELF"`, and `cause.chain` has the schemas that lead
  back to the first. The
  [`schema-applies-itself`](../linting/rules/schema-applies-itself.md)
  lint rule reports where.
- **Its dialect isn't defined.** The code is `"ERR_DIALECT_NOT_DEFINED"`
  when a schema in a registry has a `$schema` that isn't one of the config's
  `dialects` or a meta-schema in the registry. The dialect is
  `cause.dialect`:

  ```text
  'https://example.com/person' is in the registry, but it can't be identified until the 'https://example.com/my-dialect' dialect is defined
  ```

When a schema in a registry has the URI but can't be used, that's an error,
and the URI isn't retrieved instead, even if `allowRetrieval` allows it.
