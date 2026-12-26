# Migrate from v1

v2 is a new API for the same job. v1 kept schemas, keywords, and settings
in global state that every call shared. In v2, a config holds the dialects
and settings, a registry holds the schemas you give it, and you pass them to
each call. Nothing is global, so two parts of an application can use
different settings without affecting each other.

This page lists each change that can break code, and what to do about it.
TypeScript reports most of them, except the ones about what's retrieved,
which don't change any types.

## Requirements

v2 needs Node.js 24 or later. In browsers, it supports Chrome and Edge 126,
Firefox 131, Safari 18.4, and later versions. `@hyperjump/browser` v2 is a
peer dependency, so npm installs it along with this package. For more
information, see [Getting started](getting-started.md#install).

## A config replaces global state

In v1, you imported a dialect's entry point, like
`@hyperjump/json-schema/draft-2020-12`, and its functions used global
state. In v2, every function is in `@hyperjump/json-schema`. Dialects are
values you give to `jsonSchemaConfig`, and you import each one from its own
entry point, like `draft202012Dialect` from
`@hyperjump/json-schema/draft-2020-12`.

`registerSchema` becomes a `SchemaRegistry`. A registry never changes, so
`with` returns a new registry that has the schema. Pass the registry to
each call that needs its schemas:

```typescript
// v1
import { registerSchema, validate } from "@hyperjump/json-schema/draft-2020-12";

registerSchema({
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "string"
}, "https://example.com/string");

const output = await validate("https://example.com/string", "foo");

// v2
import { SchemaRegistry, jsonSchemaConfig, validate } from "@hyperjump/json-schema";
import { draft202012Dialect } from "@hyperjump/json-schema/draft-2020-12";

const config = jsonSchemaConfig({ dialects: [draft202012Dialect] });

const registry = new SchemaRegistry().with({
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "string"
}, { retrievalUri: "https://example.com/string" });

const valid = await validate(config, "https://example.com/string", "foo", { registry });
```

A config starts with no dialects, so give it every dialect your schemas
use. If a schema is in a dialect the config doesn't have, that's an error.
For more information, see [Dialects](guides/dialects.md).

| In v1 | In v2 |
| --- | --- |
| `registerSchema(schema, retrievalUri, dialectId)` | `registry.with(schema, { retrievalUri, dialectUri })` |
| `unregisterSchema(uri)` | `registry.without(uri)` |
| `hasSchema(uri)`, `getAllRegisteredSchemaUris()` | None. A registry holds what you give it. |
| A schema every call needs, like a custom meta-schema | The config's `registry` option |

For more information, see [Loading schemas](guides/loading-schemas.md).

## Validating

`validate` takes the config first and the schema second. You can give the
schema as a URI or pass the schema itself. Options are the last argument:

```typescript
// v1
const output = await validate("https://example.com/string", "foo", BASIC);

// v2
const result = await validate(config, "https://example.com/string", "foo", { registry, output: BASIC });
```

In v1, `validate` without an instance compiled the schema and returned a
validator. In v2, that's `validator`:

```typescript
// v1
const isString = await validate("https://example.com/string");
isString("foo"); // { valid: true }

// v2
const isString = await validator(config, "https://example.com/string", { registry });
isString("foo"); // true
```

A v1 validator took an output format on each call, but a v2 validator gets
its output format once, from the `output` option of `validator`.

A validator can also validate JSON text or a JSON AST. With JSON text,
every error has its line and column. For more information, see
[Validating](guides/validating.md).

## Only allowed URLs are retrieved

v1 retrieved any URL that a schema referenced, including every file and
every URL on the web. v2 retrieves only the URLs that `allowRetrieval`
allows, which by default are the files in the working directory. Give
`allowRetrieval` the URLs your schemas come from:

```typescript
const config = jsonSchemaConfig({
  dialects: [draft202012Dialect],
  allowRetrieval: ["./", "https://example.com/schemas/"]
});
```

A URL that isn't allowed is an error whose `cause.code` is
`"ERR_RETRIEVAL_NOT_ALLOWED"`. Because schemas in a registry aren't
retrieved, `allowRetrieval` doesn't apply to them. For more information, see
[Controlling retrieval](guides/retrieval.md).

v1's media type plugins were global, from `addMediaTypePlugin` in
`@hyperjump/browser`. In v2, they're the config's `mediaTypes` option. For
more information, see [Configuration](guides/configuration.md).

## Formats

In v1, formats didn't validate until you imported
`@hyperjump/json-schema/formats` or `@hyperjump/json-schema/formats-lite`.
In v2, each dialect comes with its formats, but whether `format` validates
still depends on the dialect, as it did in v1.

| In v1 | In v2 |
| --- | --- |
| `import "@hyperjump/json-schema/formats-lite"` | Nothing. The formats are in the dialects. |
| `import "@hyperjump/json-schema/formats"` | `formats: fullFormats`, from `@hyperjump/json-schema/formats/full` |
| `setShouldValidateFormat(true)` | `validateFormats: true` |
| `addFormat(format)` and `setFormatHandler(...)` | A format in a dialect, with `extendDialect` |

The lite formats leave out `idn-hostname`, `idn-email`, and, in draft-07
through 2020-12, `hostname`, so in a dialect where `format` validates, a
schema that uses one of them can't be compiled without `fullFormats`. For
more information, see [Formats](guides/formats.md) and
[Custom formats](extending/formats.md).

## Output and errors

The output formats are values from `@hyperjump/json-schema` that you give
with the `output` option. In v1, they were in
`@hyperjump/json-schema/experimental`.

- `FLAG`, the default, is a `boolean`. In v1, it was `{ valid }`.
- In `BASIC` and `DETAILED`, an error's `keyword` is `ruleId`. A keyword
  that means something different in another dialect has a URI of its own,
  like `https://json-schema.org/keyword/draft-2020-12/type`.
- `instanceLocation` is a JSON Pointer, like `/age`, and `""` is the whole
  value. In v1, it was a URI fragment, like `#/age`.
- Errors from JSON text have a `place` with the line and column.
- A JSON syntax error is an error in the output, with a `source` of
  `"json"`, instead of an exception.

```typescript
// v1
const output = await validate("https://example.com/string", 42, BASIC);
output.errors[0].keyword; // "https://json-schema.org/keyword/type"

// v2
const result = await validate(config, "https://example.com/string", 42, { registry, output: BASIC });
result.errors[0].ruleId; // "https://json-schema.org/keyword/draft-2020-12/type"
```

`setOutputFormat("NAME", handler)` becomes an `OutputFormat`: a function
you pass as `output`, like the built-in formats. For more information, see
[Output and errors](guides/output.md) and
[Custom output formats](extending/output-formats.md).

An invalid schema throws a `SchemaError` instead of an `InvalidSchemaError`.
Its `messages` list every problem in the document, each with its line and
column when the schema is JSON text. Because schemas are always checked,
`setShouldMetaValidate` and `setMetaSchemaOutputFormat` are gone. For more
information, see [Invalid schemas](guides/invalid-schemas.md).

## Compiled schemas

In v1, a validator had a `serialize` method, and `restoreValidator` made a
validator from the string. In v2, `compile` makes a compiled schema,
`serialize` turns it into a string, `restore` turns the string back into a
compiled schema, and `validatorFor` makes a validator from a compiled
schema:

```typescript
// v1
const isString = await validate("https://example.com/string");
const serialized = isString.serialize();
const restored = restoreValidator(serialized);

// v2
const compiled = await compile(config, "https://example.com/string", { registry });
const serialized = serialize(compiled);
const restored = validatorFor(restore(config, serialized));
```

`restore` takes a config, which needs the same keywords and formats as the
one that compiled the schema. v1's experimental `compile` and `interpret`
are `compile` and `validatorFor` too. For more information, see
[Caching compiled schemas](guides/caching.md).

## Annotations

`annotate` takes the config and the schema, like `validate`, and returns
the output and the value as a JSON AST with annotations on its nodes. To
read them, use `annotation`, which also takes the config first:

```typescript
// v1
import { annotate } from "@hyperjump/json-schema/annotations/experimental";
import * as AnnotatedInstance from "@hyperjump/json-schema/annotated-instance/experimental";

const instance = await annotate("https://example.com/person", { name: "Jason" });
AnnotatedInstance.annotation(instance, "title", "https://json-schema.org/draft/2020-12/schema"); // ["Person"]

// v2
import { annotate, annotation } from "@hyperjump/json-schema";

const { output, node } = await annotate(config, "https://example.com/person", { name: "Jason" }, { registry });
annotation(config, node, "title"); // ["Person"]
```

The dialect URI is optional in v2. You only need it for a name that isn't
the same keyword in every dialect in the config, like `format` when the
config has more than one dialect. See
[Ambiguous names](guides/annotations.md#ambiguous-names).

v1's `annotate` without an instance returned a function that annotates
values. In v2, that's `annotator`.

v1's `annotate` also threw a `ValidationError` for a value that isn't
valid. In v2, `output` is `false` instead, and a value that fails the schema
has no annotations.

The nodes are `@hyperjump/browser`'s JSON AST, so use its functions, like
`jsonStep` and `jsonObjectEntries`, where v1 had `step` and `entries` in
the annotated instance API. For more information, see
[Annotations](guides/annotations.md).

## Bundling

`bundle` moved from `@hyperjump/json-schema/bundle` to
`@hyperjump/json-schema`. Like the other functions, it takes the config
first and the schema second, and the registry is an option:

```typescript
// v1
import { bundle } from "@hyperjump/json-schema/bundle";

const bundled = await bundle("https://example.com/main");

// v2
import { bundle } from "@hyperjump/json-schema";

const bundled = await bundle(config, "https://example.com/main", { registry });
```

v1's options still work. If you used the `URI` and `UUID` constants for
`definitionNamingStrategy`, use the strings `"uri"` and `"uuid"` instead.

Schemas in files are bundled the way they were in v1: each embedded file is
identified by a relative path, like `address.schema.json`, and the main
schema has no identifier. In v2, you can also give the main schema an
identifier with the new `id` option, and the other files get absolute
identifiers from where they are relative to it:

```typescript
const bundled = await bundle(config, "./schemas/person.schema.json");
Object.keys(bundled.$defs); // ["address.schema.json"]

const identified = await bundle(config, "./schemas/person.schema.json", {
  id: "https://example.com/schemas/person.schema.json"
});
Object.keys(identified.$defs);
// ["https://example.com/schemas/address.schema.json"]
```

You need `id` if one of the files references the main schema by its path, or
if you use the bundle as a value instead of from a file or a URL.

Two changes can affect the bundles you get:

- An embedded schema that has a `$schema` keeps it. v1 removed it when the
  dialect was the same as the main schema's. In draft-04 to draft-07, v2
  always removes it, even with `alwaysIncludeDialect`, because those drafts
  only allow `$schema` at the document's root.
- Some schemas that v1 bundled are errors in v2, because the bundle wouldn't
  mean the same thing as the original schemas. For example, you can't embed
  a 2020-12 schema in a draft-07 schema. See
  [When a schema can't be bundled](guides/bundling.md#when-a-schema-cant-be-bundled).

For more information, see [Bundling](guides/bundling.md).

## Custom keywords, vocabularies, and dialects

Keywords work differently in v2. A v1 keyword had `compile` and `interpret`
functions that validated values. A v2 keyword has a `shape`, which says
where its value has schemas, and a `lower` function, which says what it
means as an expression in the kernel, a small language of operations that
every built-in keyword lowers to. Because every keyword says what it means,
lint rules and output formats work with yours. A keyword that the kernel
can't express can still have an `evaluate` function.

| In v1 | In v2 |
| --- | --- |
| `addKeyword({ id, compile, interpret })` | A `Keyword`: `{ uri, shape, check, lower, evaluate }`. See [Custom keywords](extending/keywords.md). |
| `defineVocabulary(id, keywords)` | The config's `vocabularies` option. See [Dialects](guides/dialects.md#custom-meta-schemas). |
| `loadDialect(id, vocabularies)` | A `DialectConfig`, or `extendDialect` to add to one. See [Custom dialects](extending/dialects.md). |
| `getKeyword`, `getKeywordId`, `getKeywordName`, `getKeywordByName` | A dialect's `keywords`, like `v1Dialect.keywords.type` |
| `EvaluationPlugin` with `beforeSchema`, `beforeKeyword`, `afterKeyword`, and `afterSchema` | The same hooks, with different arguments. See [Evaluation plugins](extending/plugins.md). |

## What's gone

- The `@hyperjump/json-schema/instance/experimental` API. A value is a JSON
  AST from `@hyperjump/browser`. See
  [Validating](guides/validating.md#a-json-ast-node).
- `getSchema`, `buildSchemaDocument`, `canonicalUri`, and `toSchema`. Browse
  schemas in a session. See [Sessions](extending/sessions.md).
- Every `set` and `get` function for global settings. Their settings are
  options of the config or of each call.
- The OpenAPI dialects. They're in their own package,
  [`@hyperjump/openapi`](https://github.com/hyperjump-io/openapi/blob/main/website/README.md).

## What's new

- [Linting](linting/README.md) finds schemas that work but probably don't
  mean what their author meant.
- Errors from JSON text have their line and column, including syntax
  errors. See [Validating](guides/validating.md#json-text).
- Each dialect has a TypeScript type, so a misspelled keyword in a schema you
  write in code is a type error. See [Schema types](guides/schema-types.md).
- JSON Schema v1, `https://json-schema.org/v1`, is a dialect. See
  [Dialects](guides/dialects.md).
- Plugins for [unified](unified/README.md) validate and lint JSON files.
