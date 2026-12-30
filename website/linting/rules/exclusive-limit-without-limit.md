# `exclusive-limit-without-limit`

In `recommended`, as an error.

A draft-04 `exclusiveMaximum` without a `maximum`, or an `exclusiveMinimum`
without a `minimum`. In draft-04, they're booleans that make the limit next to
them exclusive. Without that limit, they have no effect.

To fix it, add the missing limit, or remove the exclusive one. If the other limit
is there, like a `minimum` next to an `exclusiveMaximum`, one of them might be the
wrong keyword.

The limit has to be in the same schema. A `maximum` in another schema, like one in
`allOf`, doesn't count.

It's an error because draft-04 requires the limit, so other implementations might
reject the schema.

The rule only applies to draft-04. In later dialects, `exclusiveMaximum` and
`exclusiveMinimum` are numbers that work on their own. It has no options.

## Examples

### Reported

#### `exclusiveMaximum` without `maximum`

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "type": "object",
  "properties": {
    "discount": { "type": "number", "exclusiveMaximum": true }
  }
}
```

> 'exclusiveMaximum' has no effect without 'maximum'

#### `exclusiveMaximum` with `minimum`

This is meant to require a price greater than 0, but `exclusiveMaximum` should be
`exclusiveMinimum`, so 0 is valid.

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "type": "object",
  "properties": {
    "price": {
      "type": "number",
      "minimum": 0,
      "exclusiveMaximum": true
    }
  }
}
```

> 'exclusiveMaximum' has no effect without 'maximum'

### Not reported

#### `exclusiveMinimum` with `minimum`

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "type": "object",
  "properties": {
    "price": {
      "type": "number",
      "minimum": 0,
      "exclusiveMinimum": true
    }
  }
}
```

#### `exclusiveMinimum` as a number

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "price": { "type": "number", "exclusiveMinimum": 0 }
  }
}
```
