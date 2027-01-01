# `invalid-content`

In `recommended`, as a warning.

A string in an instance that isn't the kind of content its schema says it is, with
`contentEncoding` or `contentMediaType`. Whatever reads the string probably can't decode
or parse it. Validation doesn't tell you, because the specification says that content
can't make an instance invalid.

It's usually one of these:

- **The value was never encoded:** encode it.
- **The value has something extra:** for example, a `data:image/png;base64,` prefix isn't
  part of the base64, and `Bearer` isn't part of a JWT. Remove it.
- **The value is in a different encoding:** `base64url` uses `-` and `_` where `base64`
  uses `+` and `/`. If the value is right, change the schema's `contentEncoding`.

These are the values of `contentEncoding` that the rule checks, in uppercase or
lowercase:

| Encoding | What's valid |
| --- | --- |
| `base64` | Padded with `=`. It can have line breaks. |
| `base64url` | With or without padding |
| `base32`, `base32hex` | Uppercase, and padded with `=` |
| `base16` | Uppercase or lowercase |
| `7bit` | Only ASCII characters |
| `8bit`, `binary` | Any string |

These are the values of `contentMediaType` that the rule checks. If the value is encoded,
the rule decodes it first.

| Media type | What's valid |
| --- | --- |
| `application/json`, or one that ends with `+json` | JSON |
| `application/jwt`, or one that ends with `+jwt` | A JSON Web Token (JWT). The rule checks its format, not its signature. |

These aren't reported:

- **Other encodings and media types:** the rule doesn't check `quoted-printable`, or a
  media type like `text/csv`. If it doesn't check the encoding, it doesn't check the media
  type either.
- **JSON that doesn't match its `contentSchema`:** the rule only checks that it's JSON.
- **Anything in an invalid instance:** fix its validation errors first.

The rule applies to draft-07 and later. Draft-04 and draft-06 don't have these keywords.
It has no options.

## Examples

### Reported

#### A value that isn't encoded

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "avatar": { "type": "string", "contentEncoding": "base64" }
  }
}
```

```json instance
{ "avatar": "https://example.com/avatar.png" }
```

> The value isn't valid base64

#### A value that isn't JSON

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "settings": { "type": "string", "contentMediaType": "application/json" }
  }
}
```

```json instance
{ "settings": "{ \"theme\": dark }" }
```

> The value isn't valid JSON

#### An encoded value that isn't JSON

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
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
{ "settings": "eyAidGhlbWUiOiBkYXJrIH0=" }
```

> The decoded value isn't valid JSON

#### A value that isn't a JWT

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "token": { "type": "string", "contentMediaType": "application/jwt" }
  }
}
```

```json instance
{ "token": "Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJl" }
```

> The value isn't a valid JSON Web Token

### Not reported

#### Encoded JSON

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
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

#### A media type that isn't checked

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "report": { "type": "string", "contentMediaType": "text/csv" }
  }
}
```

```json instance
{ "report": "not, really, csv\"" }
```
