# `keyword-for-disallowed-type`

In `recommended`, as a warning.

A keyword that only applies to one type of value, where `type` doesn't allow
that type. For example, `minimum` only applies to numbers, so it does nothing in
a schema with `type: "string"`.

Usually, either the `type` is wrong or the keyword is in the wrong schema. A
common mistake is putting `minItems` in `items`, where it applies to each item,
instead of next to it. Correct the `type`, or move or remove the keyword.

The `type` can be in the same schema or in another one that has to pass for the
same value:

- In a schema that this one applies, like the one `$ref` refers to. The message
  says `'type' in '$ref'`.
- Next to the keyword this schema is in, like `anyOf` or `not`. The message says
  `'type' next to 'anyOf'`.

A keyword like that can do more harm than nothing. In `anyOf`, a schema that
ignores strings matches every string, so the whole `anyOf` stops doing anything.

A keyword in a definition isn't reported because of a `type` next to a `$ref` to
it, because the definition might be meant for other types too.

Formats are checked the same way. `date` only applies to strings, for example. A
custom format is only checked if its definition has [`types`](../../extending/formats.md).

The rule applies to every dialect. It has no options.

## Examples

### Reported

#### `minItems` in `items`

This is meant to require at least one tag, but it's on the tags themselves.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "tags": {
      "type": "array",
      "items": { "type": "string", "minItems": 1 }
    }
  }
}
```

> 'minItems' applies only to arrays, which 'type' doesn't allow

#### `type` with more than one type

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": ["string", "null"],
  "maximum": 100
}
```

> 'maximum' applies only to numbers, which 'type' doesn't allow

#### A format for another type

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "integer",
  "format": "date-time"
}
```

> The 'date-time' format applies only to strings, which 'type' doesn't allow

#### `type` next to `anyOf`

This is meant to allow a code or a positive number, but `type` only allows
strings, and every string matches the second schema.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "string",
  "anyOf": [
    { "pattern": "^[A-Z]{3}$" },
    { "minimum": 1 }
  ]
}
```

> 'minimum' applies only to numbers, which 'type' next to 'anyOf' doesn't allow

#### `type` behind a `$ref`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "#/$defs/id",
  "minLength": 8,
  "$defs": {
    "id": { "type": "integer" }
  }
}
```

> 'minLength' applies only to strings, which 'type' in '$ref' doesn't allow

### Not reported

#### `minItems` next to `items`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "tags": {
      "type": "array",
      "items": { "type": "string" },
      "minItems": 1
    }
  }
}
```

#### Keywords for each type that's allowed

`integer` allows the keywords for numbers.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": ["integer", "string"],
  "minimum": 1,
  "maxLength": 5
}
```
