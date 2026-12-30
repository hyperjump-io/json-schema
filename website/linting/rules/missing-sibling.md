# `missing-sibling`

In `recommended`, as a warning.

A keyword that has no effect, because it only works with another keyword that isn't
there. Whatever it was meant to check isn't checked.

| Keyword | What it needs | Dialects |
| --- | --- | --- |
| `then`, `else` | `if` | Draft-07 and later |
| `minContains`, `maxContains` | `contains` | 2019-09 and later |
| `contentSchema` | `contentMediaType` | 2019-09 and later |
| `additionalItems` | `items` with an array of schemas | Draft-04 through 2019-09 |

To fix it, add the missing keyword, or move the two into the same schema. A keyword
in another schema doesn't count, like one in `allOf` or in the schema a `$ref`
refers to.

If you didn't mean to use the other keyword:

- **`then` or `else`:** if the schema should always apply, use `allOf` instead.
- **`minContains` or `maxContains`:** to limit how many items an array has, use
  `minItems` or `maxItems`.
- **`contentSchema`:** it describes what's inside a string, like JSON that's been
  serialized. If the value is JSON itself, use keywords like `type` and `properties`
  instead.
- **`additionalItems`:** if `items` is one schema, it already applies to every item,
  so remove `additionalItems`.

An `if` without `then` or `else` is reported by
[`if-without-then-else`](if-without-then-else.md), and a draft-04 `exclusiveMaximum`
without `maximum` by
[`exclusive-limit-without-limit`](exclusive-limit-without-limit.md).

The rule also applies to custom dialects that have these keywords, even under other
names. It has no options.

## Examples

### Reported

#### `then` without `if`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" },
    "state": { "type": "string" }
  },
  "then": { "required": ["state"] }
}
```

> 'then' has no effect without 'if'

#### `if` in a different schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" },
    "state": { "type": "string" },
    "province": { "type": "string" }
  },
  "allOf": [
    {
      "if": {
        "properties": { "country": { "const": "US" } },
        "required": ["country"]
      },
      "then": { "required": ["state"] }
    }
  ],
  "else": { "required": ["province"] }
}
```

> 'else' has no effect without 'if'

#### `maxContains` without `contains`

This is meant to allow up to 10 tags, which is what `maxItems` is for.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "tags": {
      "type": "array",
      "items": { "type": "string" },
      "maxContains": 10
    }
  }
}
```

> 'maxContains' has no effect without 'contains'

#### `contentSchema` without `contentMediaType`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "payload": {
      "type": "string",
      "contentSchema": {
        "type": "object",
        "required": ["event"]
      }
    }
  }
}
```

> 'contentSchema' has no effect without 'contentMediaType'

#### `additionalItems` when `items` is a schema

`items` already applies to every item, so there aren't any additional ones.

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "array",
  "items": { "type": "number" },
  "additionalItems": false
}
```

> 'additionalItems' has no effect when 'items' is a schema, not an array of schemas

### Not reported

#### `then` with `if`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" },
    "state": { "type": "string" }
  },
  "if": {
    "properties": { "country": { "const": "US" } },
    "required": ["country"]
  },
  "then": { "required": ["state"] }
}
```

#### `additionalItems` with an array in `items`

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "array",
  "items": [
    { "type": "number", "title": "Latitude" },
    { "type": "number", "title": "Longitude" }
  ],
  "additionalItems": false
}
```
