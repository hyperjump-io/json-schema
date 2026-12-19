# `invalid-content`

In `recommended`, as a warning.

A rule for instances. A string that isn't the content its schema says it
is. `contentEncoding` and `contentMediaType` are annotations, so the spec
says validation doesn't check them, and an instance with a string that
doesn't decode is valid.

- **`contentEncoding`:** the string has to be in the encoding: `base64`,
  `base32`, or `base16` as RFC 4648 defines them, with their padding, or
  `7bit`, which is ASCII. `base16` can be lowercase. The name of an
  encoding isn't case sensitive. `8bit` and `binary` allow any string.
  `quoted-printable` and encodings it doesn't know aren't checked.
- **`contentMediaType`:** a JSON media type, `application/json` or one
  with a `+json` suffix, has to parse as JSON, after it's decoded and read
  as UTF-8. Other media types aren't checked, and neither is a media type
  when the encoding isn't checked, since then the content isn't known.

`contentSchema` isn't checked, so content that parses as JSON but doesn't
match its schema isn't reported.

Only schemas the instance passes count. The content keywords are in
draft-07, 2019-09, 2020-12, and v1. An invalid instance isn't annotated,
so this rule reports nothing until its errors are fixed. It has no
options.

## Examples

### Reported

#### A string that isn't base64

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
    "avatar": { "type": "string", "contentEncoding": "base64" }
  }
}
```

```json instance
{ "avatar": "not base64!" }
```

> 'contentEncoding' says this is base64, but it isn't

#### A string that isn't JSON

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
    "settings": { "type": "string", "contentMediaType": "application/json" }
  }
}
```

```json instance
{ "settings": "{ \"theme\": dark }" }
```

> 'contentMediaType' says this is application/json, but it isn't valid JSON

### Not reported

#### Encoded JSON

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
    "settings": {
      "type": "string",
      "contentEncoding": "base64",
      "contentMediaType": "application/json"
    }
  }
}
```

```json instance
{ "settings": "eyAidGhlbWUiOiAiZGFyayIgfQ==" }
```

#### A media type it doesn't check

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
    "report": { "type": "string", "contentMediaType": "text/csv" }
  }
}
```

```json instance
{ "report": "not, really, csv\"" }
```
