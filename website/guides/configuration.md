# Configuration

## The config

```typescript
import { jsonSchemaConfig } from "@hyperjump/json-schema";
import { draft202012Dialect } from "@hyperjump/json-schema/draft-2020-12";
import { fullFormats } from "@hyperjump/json-schema/formats/full";

const config = jsonSchemaConfig({
  dialects: [draft202012Dialect],
  formats: fullFormats,
  defaultDialects: { "./schemas/": "https://json-schema.org/draft/2020-12/schema" },
  validateFormats: true,
  allowRetrieval: ["./", "https://schemas.example.com/"]
});
```

`jsonSchemaConfig` makes the config, a `JsonSchemaConfig`. It's a plain
object: `@hyperjump/browser`'s config, with the JSON Schema media types in
its `mediaTypes`. Every operation takes it first, and sessions are made
from it. Most applications make one config and use it everywhere. Its
dialects give the config its [schema type](schema-types.md).

### What schemas can use

These options decide what schemas can use.

| Option | Default | What it does |
| --- | --- | --- |
| `dialects` | None | The dialects schemas can use, with their keywords and formats. See [Dialects](dialects.md). |
| `formats` | None | Definitions for formats the dialects have but don't come with, like `fullFormats` for `idn-hostname`, `idn-email`, and draft-07 through 2020-12's `hostname`. See [Formats](formats.md). To add a new format, see [Custom formats](../extending/formats.md). |
| `keywords` | None | Keywords that replace a dialect's keywords or that a dialect names by URI. See [Custom keywords](../extending/keywords.md). |
| `vocabularies` | None | Vocabularies meta-schemas can use with `$vocabulary`. See [Dialects](dialects.md#custom-meta-schemas). |
| `defaultDialects` | None | The dialect of documents without `$schema`, by URL. A JSON file it gives a dialect is a schema. See [Dialects](dialects.md#schemas-without-schema). |
| `validateFormats` | The dialect's | Whether `format` validates in every dialect. See [Formats](formats.md). |

The config's first media type, JSON Schema, keeps its definitions by URI
in its `definitions` property: its `keywords`, `formats`, `dialects`, and
`vocabularies`. They're the ones from the options, then the ones its
dialects bring. The keys for dialects and vocabularies are URIs without a
fragment. A dialect that a meta-schema defines isn't in `dialects`, so to
find one of those, use `getDialect` with a session.

```typescript
config.mediaTypes[0].definitions.dialects;
```

### How schemas are found

These options come from `@hyperjump/browser` and go into the config
unchanged, except `httpCache`, which `jsonSchemaConfig` puts on the
`stack`.

| Option | Default | What it does |
| --- | --- | --- |
| `mediaTypes` | JSON Schema and JSON | More media types documents can be in, like `jrefMediaType` from `@hyperjump/browser` for JRef. They come after JSON Schema's. See [browser's media types](https://github.com/hyperjump-io/browser/blob/main/website/media-types.md). |
| `registry` | None | Schemas for every call and session, like custom meta-schemas. See [Loading schemas](loading-schemas.md#schemas-for-every-call). |
| `allowRetrieval` | `["./"]` | The URLs schemas can be retrieved from. See [Controlling retrieval](retrieval.md). |
| `headers` | None | Headers to send with requests, such as credentials, by URL. See [Controlling retrieval](retrieval.md#sending-credentials). |
| `stack` | `http:`, `https:`, and `file:`, one for each session | What schemas are retrieved through, such as a transport with more URL schemes. See [browser's layers](https://github.com/hyperjump-io/browser/blob/main/website/layers.md). |
| `httpCache` | None | An HTTP cache every call and session made with the config shares, on top of the `stack`, which keeps responses in this store: a `MemoryCacheStore`, a `FileCacheStore`, or your own. For Node.js. See [Retrieving less](retrieval.md#retrieving-less). |

The config takes `@hyperjump/browser`'s other options too, like
`maxRedirects`.

## Per call

Every operation, such as `validate`, `validator`, `compile`, `bundle`, or
`lint`, takes options that apply to that call only.

| Option | What it does |
| --- | --- |
| `registry` | Schemas for this call. The call sees them and the config's `registry` as one registry. |
| `allowRetrieval` | Replaces the config's `allowRetrieval` |
| `defaultDialects` | Replaces the config's `defaultDialects` |
| `dialectUri` | The dialect of a schema given to the call as a value, if it doesn't have `$schema`, like a boolean schema |

A session takes only a config, so for a session with its own registry,
`allowRetrieval`, or `defaultDialects`, give it a config that has them, like
`new Hyperjump({ ...config, registry })`, with `Hyperjump` from
`@hyperjump/browser`.

## Per validator

`validate`, `validator`, `annotate`, `annotator`, `validatorFor`, and
`annotatorFor` also take these:

| Option | Default | What it does |
| --- | --- | --- |
| `input` | `"value"` | What the instance is: `"value"`, `"json"` (JSON text), or `"node"` (a JSON AST). See [Validating](validating.md#what-to-validate). |
| `output` | `FLAG` | `FLAG`, `BASIC`, `DETAILED`, or one of your own. See [Output and errors](output.md). |
| `plugins` | None | [Evaluation plugins](../extending/plugins.md) that observe the evaluation |
