# Formats

`format` says what kind of string a value is, like `"email"` or
`"date-time"`. Whether it validates by default depends on the dialect, and
you can [change the default](#turning-validation-on-or-off).

| Dialect | By default |
| --- | --- |
| v1, draft-04 to draft-07 | `format` validates. |
| 2019-09, 2020-12 | `format` only annotates. A value that isn't an email is still valid. |

A format only applies to values of its type. `"email"` only checks strings,
so `42` is valid against `{ "format": "email" }`. Use `type` to require a
string.

## Turning validation on or off

The `validateFormats` option of `jsonSchemaConfig` overrides the dialect
for every schema:

```typescript
const config = jsonSchemaConfig({
  dialects: [draft202012Dialect],
  validateFormats: true
});
```

To turn it on for only some 2020-12 schemas, leave `validateFormats` out and
give those schemas a [custom meta-schema](dialects.md#custom-meta-schemas)
that uses the `format-assertion` vocabulary:

```json {10}
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://example.com/strict-formats",
  "$vocabulary": {
    "https://json-schema.org/draft/2020-12/vocab/core": true,
    "https://json-schema.org/draft/2020-12/vocab/applicator": true,
    "https://json-schema.org/draft/2020-12/vocab/unevaluated": true,
    "https://json-schema.org/draft/2020-12/vocab/validation": true,
    "https://json-schema.org/draft/2020-12/vocab/meta-data": true,
    "https://json-schema.org/draft/2020-12/vocab/format-assertion": true,
    "https://json-schema.org/draft/2020-12/vocab/content": true
  }
}
```

Formats then validate in any schema whose `$schema` is
`https://example.com/strict-formats`.

## Checking formats that only annotate

Where `format` only annotates, you can still find values that aren't in
their format:

- When you lint a value, the
  [`invalid-format`](../linting/rules/invalid-format.md) rule warns about
  them.
- The `formats` option of `annotate` marks them. See
  [Annotations](annotations.md#formats-a-value-isnt-in).

Both check only the formats that have a definition in the config, and they
don't tell you about the ones they skip. Without `fullFormats`, that
includes 2020-12's `hostname`.

## Which formats there are

Each dialect has the formats its spec defines:

| Dialect | Formats |
| --- | --- |
| v1 | `date-time`, `date`, `time`, `duration`, `email`, `idn-email`\*, `hostname`, `idn-hostname`\*, `ipv4`, `ipv6`, `uri`, `uri-reference`, `iri`, `iri-reference`, `uuid`, `uri-template`, `json-pointer`, `relative-json-pointer`, `regex` |
| 2019-09, 2020-12 | `date-time`, `date`, `time`, `duration`, `email`, `idn-email`\*, `hostname`\*, `idn-hostname`\*, `ipv4`, `ipv6`, `uri`, `uri-reference`, `iri`, `iri-reference`, `uuid`, `uri-template`, `json-pointer`, `relative-json-pointer`, `regex` |
| draft-07 | `date-time`, `date`, `time`, `email`, `idn-email`\*, `hostname`\*, `idn-hostname`\*, `ipv4`, `ipv6`, `uri`, `uri-reference`, `iri`, `iri-reference`, `uri-template`, `json-pointer`, `relative-json-pointer`, `regex` |
| draft-06 | `date-time`, `email`, `hostname`, `ipv4`, `ipv6`, `uri`, `uri-reference`, `uri-template`, `json-pointer` |
| draft-04 | `date-time`, `email`, `hostname`, `ipv4`, `ipv6`, `uri` |

\* Needs `fullFormats`. Checking these formats correctly takes large tables
of Unicode data, which would make every bundle larger, so the dialects don't
come with them. If your schemas use one, add `fullFormats` to the config:

```typescript
import { fullFormats, jsonSchemaConfig } from "@hyperjump/json-schema";
import { draft202012Dialect } from "@hyperjump/json-schema/draft-2020-12";

const config = jsonSchemaConfig({
  dialects: [draft202012Dialect],
  formats: fullFormats,
  validateFormats: true
});
```

The `hostname` in v1, draft-04, and draft-06 is a simpler one that doesn't
check internationalized labels, so those dialects come with it.

The `formats` option only adds definitions for formats a dialect already
has. To add a format of your own, see
[Custom formats](../extending/formats.md).

## Formats that can't be checked

When formats validate, a schema that uses a format that can't be checked is
an error. Otherwise, it would accept every value without telling you.
`validator`, and every other function that compiles a schema, throws one of
these:

- **A `SchemaError`**, for a format the dialect doesn't define, like
  `"phone"`, in v1 or 2020-12. It's a problem in the schema, so the error
  points to it, wherever it is in the document, and `lint` reports it too.
  draft-04 to 2019-09 ignore formats they don't define.
- **An `Error`**, for a format that needs `fullFormats` when the config
  doesn't have it. It's a problem with the config, so `lint` doesn't report
  it. You only get this error if the schema you compile uses the format, not
  if it's in a definition that nothing references.
