# Configuration

There are three places to set options:

- **The config** has the options that apply everywhere, like the dialects your
  schemas use. You make it once and pass it to each function that reads schemas.
- **A call**, like `validate` or `bundle`, can have options that only apply to
  that call, like the schemas it uses.
- **A validator or annotator** has options for how it evaluates values, like
  the kind of output you get.

## The config

You make a config with `jsonSchemaConfig`. Most applications make one and use it
everywhere:

```typescript
import { jsonSchemaConfig } from "@hyperjump/json-schema";
import { draft202012Dialect } from "@hyperjump/json-schema/draft-2020-12";
import { fullFormats } from "@hyperjump/json-schema/formats/full";

const config = jsonSchemaConfig({
  dialects: [draft202012Dialect],
  formats: fullFormats,
  defaultDialects: {
    "./schemas/": "https://json-schema.org/draft/2020-12/schema"
  },
  validateFormats: true,
  allowRetrieval: ["./", "https://schemas.example.com/"]
});
```

The config is a plain object, so you can make a changed copy of it, like
`{ ...config, allowRetrieval: [] }`. That works for the options in
[How schemas are found](#how-schemas-are-found), except `httpCache` and
`mediaTypes`, and for `defaultDialects`. To change any other option, call
`jsonSchemaConfig` again.

In TypeScript, the config's dialects also decide which schemas you can pass
as values. See [Schema types](schema-types.md).

### What schemas can use

| Option | Default | What it does |
| --- | --- | --- |
| `dialects` | None | The dialects schemas can use, with their keywords and formats. No dialect is built in, so you almost always need at least one. See [Dialects](dialects.md). |
| `formats` | None | Definitions for formats the dialects have but don't come with, like `fullFormats` for `idn-hostname`, `idn-email`, and draft-07 through 2020-12's `hostname`. See [Formats](formats.md). To add a new format, see [Custom formats](../extending/formats.md). |
| `keywords` | None | Keywords that replace a dialect's keywords or that a dialect names by URI. See [Custom keywords](../extending/keywords.md). |
| `vocabularies` | None | Vocabularies meta-schemas can use with `$vocabulary`. See [Dialects](dialects.md#custom-meta-schemas). |
| `defaultDialects` | None | The dialects of documents without `$schema`, by URL. A JSON file at one of these URLs is read as a schema. See [Dialects](dialects.md#schemas-without-schema). |
| `validateFormats` | The dialect's | Whether `format` validates in every dialect. See [Formats](formats.md). |

### How schemas are found

| Option | Default | What it does |
| --- | --- | --- |
| `registry` | None | Schemas for every call and session, like custom meta-schemas. See [Loading schemas](loading-schemas.md#schemas-for-every-call). |
| `allowRetrieval` | `["./"]` | The URLs schemas can be retrieved from. Your list replaces the default, so include `"./"` if you still want it. See [Controlling retrieval](retrieval.md). |
| `headers` | None | Headers to send with requests, such as credentials, by URL. See [Controlling retrieval](retrieval.md#sending-credentials). |
| `httpCache` | None | Where to keep HTTP responses, so a schema from a server isn't retrieved again on every call. For Node.js. See [Retrieving less](retrieval.md#retrieving-less). |
| `mediaTypes` | JSON Schema and JSON | More media types documents can be in, like `jrefMediaType` from `@hyperjump/browser` for JRef. See [browser's media types](https://github.com/hyperjump-io/browser/blob/main/website/media-types.md). |
| `stack` | `http:`, `https:`, and `file:` | What schemas are retrieved through, such as a transport with more URL schemes. See [browser's layers](https://github.com/hyperjump-io/browser/blob/main/website/layers.md). |
| `maxRedirects` | `20` | How many redirects a request can follow |
| `redirectSchemes` | `["http:", "https:"]` | The URL schemes a redirect can lead to. See [browser's redirects](https://github.com/hyperjump-io/browser/blob/main/website/redirects.md). |
| `maxReferences` | `20` | How many references [`browse`](../extending/sessions.md#browsing) can follow in a row |

## Per call

`validate`, `validator`, `annotate`, `annotator`, `compile`, `bundle`, and `lint`
take these options, which apply to that call only:

| Option | What it does |
| --- | --- |
| `registry` | Schemas for this call. They're added to the ones in the config's `registry`. See [Loading schemas](loading-schemas.md). |
| `allowRetrieval` | Replaces the config's `allowRetrieval` |
| `defaultDialects` | Replaces the config's `defaultDialects` |
| `dialectUri` | The dialect of a schema given to the call as a value, if it doesn't have `$schema`, like a boolean schema |

A [session](../extending/sessions.md) only takes a config, so to give one these
options, put them in its config. Unlike a call's `registry`, a `registry` you put
in a copy of the config replaces the one that was there.

### Bundling

`bundle` also takes these. See [Bundling](bundling.md#options).

| Option | Default | What it does |
| --- | --- | --- |
| `id` | None | The main schema's identifier, if it doesn't have one |
| `externalSchemas` | None | Schemas to leave out of the bundle |
| `alwaysIncludeDialect` | `false` | Whether every embedded schema gets a `$schema`, even if it isn't needed |
| `definitionNamingStrategy` | `"uri"` | How embedded schemas are named: `"uri"` or `"uuid"` |

### Linting

`lint` also takes these. See [Linting from code](../linting/from-code.md).

| Option | Default | What it does |
| --- | --- | --- |
| `plugins` | The recommended preset | The rules and presets to lint with |
| `schema` | None | The schema the document is an instance of |

## Per validator

These options are for `validate`, `validator`, `annotate`, and `annotator`, and
for `validatorFor` and `annotatorFor`, which make a function from a
[compiled schema](validating.md#keeping-a-compiled-schema):

| Option | Default | What it does |
| --- | --- | --- |
| `input` | `"value"` | What the instance is: `"value"`, `"json"` (JSON text), or `"node"` (a JSON AST). See [Validating](validating.md#what-to-validate). |
| `output` | `FLAG` | `FLAG`, `BASIC`, `DETAILED`, or one of your own. See [Output and errors](output.md). |
| `plugins` | None | [Evaluation plugins](../extending/plugins.md) that observe the evaluation |

### Annotating

`annotate`, `annotator`, and `annotatorFor` also take these:

| Option | Default | What it does |
| --- | --- | --- |
| `evaluated` | `false` | Whether nodes get the properties and items a schema evaluated. See [What a schema evaluated](annotations.md#what-a-schema-evaluated). |
| `formats` | `false` | Whether nodes get the formats their value isn't in. See [Formats a value isn't in](annotations.md#formats-a-value-isnt-in). |
