# `invalid-format`

In `recommended`, as a warning.

A value in an instance that isn't in the `format` its schema says it is, like an `email`
that isn't an email address. Whatever reads the value might reject it. In 2019-09 and
2020-12, `format` is only an annotation, so the instance is valid, and validation doesn't
tell you.

To fix it, correct the value. If the value is right, the schema has the wrong `format`, so
change that. If you want these to be validation errors instead, turn on
[`validateFormats`](../../guides/formats.md#turning-validation-on-or-off).

If a schema allows more than one format, like an `anyOf` with `ipv4` and `ipv6`, the value
only has to be in one of them. Property names are checked too, if the schema uses `format`
in `propertyNames`.

These aren't reported:

- **Formats that validate:** in v1 and draft-04 through draft-07, or with
  `validateFormats`, a value that isn't in its format is a validation error.
- **Formats that need `fullFormats`:** `idn-email`, `idn-hostname`, and the `hostname` in
  2019-09 and 2020-12 aren't checked unless you
  [add them to your configuration](../../guides/formats.md#which-formats-there-are).
- **Formats the dialect doesn't have:** for example, `"format": "phone"`.
- **Values that the format doesn't apply to:** `email` only applies to strings, so a number
  isn't reported.
- **Anything in an invalid instance:** fix its validation errors first.

The rule applies to every dialect where `format` doesn't validate. It has no options.

## Examples

### Reported

#### A value that isn't an email address

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "email": { "type": "string", "format": "email" }
  }
}
```

```json instance
{ "email": "jason at example.com" }
```

> The value isn't a valid email

#### A value that isn't in any of the formats

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "address": {
      "type": "string",
      "anyOf": [{ "format": "ipv4" }, { "format": "ipv6" }]
    }
  }
}
```

```json instance
{ "address": "localhost" }
```

> The value isn't a valid ipv4 or ipv6

### Not reported

#### A value in one of the formats

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "address": {
      "type": "string",
      "anyOf": [{ "format": "ipv4" }, { "format": "ipv6" }]
    }
  }
}
```

```json instance
{ "address": "192.0.2.1" }
```

#### A value of another type

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "expires": { "type": ["string", "integer"], "format": "date" }
  }
}
```

```json instance
{ "expires": 1798761600 }
```
