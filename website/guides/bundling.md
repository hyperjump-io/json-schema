# Bundling

`bundle` combines a schema and every schema it references into one
document. Use it to publish a schema that works without its files, or to
give a schema to a tool that can't follow references between documents.

```typescript
import { writeFile } from "node:fs/promises";
import { bundle } from "@hyperjump/json-schema";

const bundled = await bundle(config, "./schemas/person.schema.json");

const json = JSON.stringify(bundled, null, 2);
await writeFile("./person.bundle.schema.json", json);
```

`bundle` returns the bundle as a plain JSON value, so you can write it to a
file or send it in a response.

For example, `person.schema.json` references `address.schema.json`:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "address": { "$ref": "./address.schema.json" }
  }
}
```

This is `address.schema.json`:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "street": { "type": "string" }
  }
}
```

The bundle has both:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "address": { "$ref": "./address.schema.json" }
  },
  "$defs": {
    "address.schema.json": {
      "$schema": "https://json-schema.org/draft/2020-12/schema",
      "$id": "address.schema.json",
      "type": "object",
      "properties": {
        "street": { "type": "string" }
      }
    }
  }
}
```

Each referenced schema is embedded in the main schema's `$defs`, or its
`definitions` in draft-04 to draft-07. The references themselves don't
change. They find the embedded schema by its `$id`, the way the 2020-12 spec
describes bundling. The bundle validates exactly like the schemas it was made
from.

## Identifying the schemas

Every schema that's embedded in a bundle needs an identifier, because that's
how references find it. How a schema gets one depends on where it comes from.

### Files

An embedded file is identified by its path relative to the main schema. In the
example, `address.schema.json` is next to `person.schema.json`, so its `$id` is
`address.schema.json`, and `./address.schema.json` still finds it. The main
schema isn't given an `$id`.

```typescript
const bundled = await bundle(config, "./schemas/person.schema.json");

Object.keys(bundled.$defs); // ["address.schema.json"]
```

A relative `$id` is resolved against wherever the bundle is, so this works
when the bundle is in a file or at a URL.

### Files with absolute identifiers

To give files absolute identifiers instead, use the `id` option. It's the main
schema's `$id`, and the other files' are resolved against it:

```typescript
const bundled = await bundle(config, "./schemas/person.schema.json", {
  id: "https://example.com/schemas/person.schema.json"
});

Object.keys(bundled.$defs);
// ["https://example.com/schemas/address.schema.json"]
```

You need `id` in these cases:

- **You use the bundle as a value**, like `validator(config, bundled)`. A
  value has no location to resolve a relative `$id` against.
- **A file references the main schema by its path**, like an
  `address.schema.json` that references `./person.schema.json`. Without an
  `$id`, the main schema wouldn't be found if the bundle has another name, so
  `bundle` throws.

If your schemas reference files in directories above the main schema, `id`
needs at least that many directories in its path. For example, with an `id` of
`https://example.com/person`, `./address` and `../address` would be the same
URL. `bundle` throws if two schemas would get the same identifier. Without
`id`, the same is true of the URL you put the bundle at.

### Schemas with an `$id`

A schema that has an `$id` keeps it, even if you pass `id`. References have to
use that `$id`, not the file's path, and the schema has to be somewhere
`bundle` can find it by its `$id`, such as a
[registry](loading-schemas.md#registries):

```typescript
import { readFile } from "node:fs/promises";
import { SchemaRegistry } from "@hyperjump/json-schema";

const address = await readFile("./schemas/address.schema.json", "utf8");
const registry = new SchemaRegistry().with(address);

const uri = "./schemas/person.schema.json";
const bundled = await bundle(config, uri, { registry });
```

A schema from a URL or a registry that has no `$id` is identified by its URI.

### Schemas given as values

If you give `bundle` a schema as a value and it has no `$id`, `id` identifies
it. Without `id`, the bundle has no identifier, which is fine if you only
embed schemas that have their own.

## What's bundled

- The whole document the URI is in.
- Every document it references with `$ref`, or `$dynamicRef` in 2020-12.
  This includes references from definitions that nothing uses.
- Schemas in any dialect. A schema whose dialect is different from the main
  schema's keeps its `$schema`.

Meta-schemas aren't bundled. If your schemas use a
[custom meta-schema](dialects.md#custom-meta-schemas), whoever uses the bundle
needs that meta-schema too.

## Options

```typescript
await bundle(config, uri, {
  externalSchemas: ["https://schemas.example.com/common"],
  alwaysIncludeDialect: true,
  definitionNamingStrategy: "uuid"
});
```

| Option | What it does |
| --- | --- |
| `id` | The main schema's identifier, if it doesn't have an `$id`. Other files are identified relative to it. See [Identifying the schemas](#identifying-the-schemas). It has to be an absolute URL that isn't a `file:` URL and has no fragment. |
| `externalSchemas` | Schemas that are available where the bundle is used, so they aren't embedded, and neither is anything only they reference. List a file by its path, not by the identifier it would get from `id`. |
| `alwaysIncludeDialect` | Give every embedded schema a `$schema`. By default, a schema that has one keeps it, and one that doesn't only gets it if its dialect is different from the main schema's. Draft-04 to draft-07 only allow `$schema` at the document's root, so there, no embedded schema has one. |
| `definitionNamingStrategy` | How embedded schemas are named. `"uri"` uses their identifier and is the default. `"uuid"` uses a random UUID. |

Like `validator`, `bundle` also takes `registry` and `allowRetrieval`, and
you can give it the schema as a value.

## When a schema can't be bundled

`bundle` throws instead of making a bundle that wouldn't mean the same thing as
your schemas. You can fix some of these with its options:

- **A file references the main schema by its path.** Pass `id`. See
  [Files with absolute identifiers](#files-with-absolute-identifiers).
- **Two schemas would get the same identifier.** Use a different `id`. See
  [Files with absolute identifiers](#files-with-absolute-identifiers).
- **A referenced schema is a meta-schema that defines a dialect**, like one
  with `$vocabulary`. Only a document's root defines a dialect, so it
  wouldn't work as a meta-schema in the bundle. List it in
  `externalSchemas`.
- **The name is taken.** The main schema already has a definition with the
  name an embedded schema would get. Use the `"uuid"` naming strategy.

For the others, you need to change a schema:

- **A reference finds a schema with a different identifier**, like a
  reference to the path of a file that has an `$id`. Reference its `$id`
  instead.
- **A reference finds something that isn't a schema**, like a plain JSON file.
- **Two documents have different schemas with the same identifier.** This one
  is a `SchemaError`.
- **The main schema's dialect has no `$defs` or `definitions`** to put the
  embedded schemas in.

Two more are only for draft-04 to draft-07:

- **The root of a schema in one of those drafts is a `$ref`.** The `$ref`
  replaces the whole object, so an `$id` next to it would be ignored. This
  applies to the main schema and to the ones it references.
- **The main schema is in one of those drafts, and a referenced schema is in
  another dialect.** Those drafts only allow `$schema` at the document's
  root, so the embedded schema couldn't say its dialect.

`bundle` also throws a [`SchemaError`](invalid-schemas.md) for an invalid
schema, and
[browser's error](loading-schemas.md#when-a-schema-cant-be-loaded) for a schema
that can't be found.
