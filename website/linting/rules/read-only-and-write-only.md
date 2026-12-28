# `read-only-and-write-only`

In `recommended`, as a warning.

`readOnly` and `writeOnly` both `true` for the same value. A read-only value
can't be changed, and a write-only value is never retrieved, so there's nothing
you can do with one that's both. Remove the one that's a mistake. If the value is
different when you read it and when you write it, use a separate schema for each.

The keywords can be in the same schema, or in schemas that apply to the value
together, like the ones in `allOf` and the one `$ref` refers to. If either
keyword is `true` in any of those schemas, it's `true` for the value. You can't
turn it off by adding `"writeOnly": false` next to a `$ref`.

Each schema in `anyOf` and `oneOf` is checked too, together with what applies
alongside it. The message says which one it is, like `'anyOf/0'` for the first
schema in `anyOf`. Schemas in `then` and `else` aren't checked with what's around
them.

The rule applies to draft-07 and later. Draft-04 and draft-06 don't have these
keywords. It has no options.

## Examples

### Reported

#### `readOnly` and `writeOnly` in the same schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "password": {
      "type": "string",
      "readOnly": true,
      "writeOnly": true
    }
  }
}
```

> 'readOnly' and 'writeOnly' are both true, so the value is never retrieved and can't be changed

#### `readOnly` next to a `$ref`

Every `secret` is write-only, so `password` is both.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "password": { "$ref": "#/$defs/secret", "readOnly": true }
  },
  "$defs": {
    "secret": { "type": "string", "writeOnly": true }
  }
}
```

> 'readOnly' and 'writeOnly' in '$ref' are both true, so the value is never retrieved and can't be changed

### Not reported

#### Different properties

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "id": { "type": "string", "readOnly": true },
    "password": { "type": "string", "writeOnly": true }
  }
}
```

#### Different schemas in an `anyOf`

No value is both an integer and a string, so nothing is both read-only and
write-only.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "anyOf": [
    { "type": "integer", "readOnly": true },
    { "type": "string", "writeOnly": true }
  ]
}
```
