# `then-else-without-if`

In `recommended`, as a warning.

`then` or `else` without an `if` in the same schema. Neither does anything
on its own, so whatever it was meant to check isn't checked. Add the missing
`if`, or move `then` and `else` into the schema that has it. If the schema
should always apply, use `allOf` instead.

The rule applies to draft-07 and later, which have `if`, and to custom
dialects that have it, even under another name. It has no options.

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

#### `else` without `if`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" },
    "province": { "type": "string" }
  },
  "else": { "required": ["province"] }
}
```

> 'else' has no effect without 'if'

#### `if` in a different schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" },
    "state": { "type": "string" }
  },
  "allOf": [
    {
      "if": {
        "properties": { "country": { "const": "US" } },
        "required": ["country"]
      }
    }
  ],
  "then": { "required": ["state"] }
}
```

> 'then' has no effect without 'if'

### Not reported

#### `then` and `else` with `if`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" },
    "state": { "type": "string" },
    "province": { "type": "string" }
  },
  "if": {
    "properties": { "country": { "const": "US" } },
    "required": ["country"]
  },
  "then": { "required": ["state"] },
  "else": { "required": ["province"] }
}
```

#### A property named `then` isn't a keyword

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "then": true }
}
```
