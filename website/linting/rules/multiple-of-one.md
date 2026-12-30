# `multiple-of-one`

In `recommended`, as a warning.

A `"multipleOf": 1` for a number. It only allows integers, which `type` says more
clearly.

- If the `type` allows `"number"`, change that to `"integer"` and remove the
  `multipleOf`.
- If the `type` only allows integers, remove the `multipleOf`, because it has no
  effect.

In draft-04, some implementations don't count `1.0` as an integer. `"multipleOf": 1`
allows it, so with one of those, changing the `type` to `"integer"` changes what's
valid.

An integer `type` can be in the same schema, or in one that has to pass wherever
the `multipleOf` applies, like the one `$ref` refers to. A `"number"` in another
schema isn't reported, because that schema can be used for other numbers too.

For a `multipleOf` that isn't an integer, like `0.01`, see
[`fractional-limit-for-integer`](fractional-limit-for-integer.md).

The rule applies to every dialect. It has no options.

## Examples

### Reported

#### With `"type": "number"`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "quantity": { "type": "number", "multipleOf": 1 }
  }
}
```

> 'multipleOf': 1 only allows integers, which 'type' can say with 'integer' instead of 'number'

#### With `"type": "integer"`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "quantity": { "type": "integer", "multipleOf": 1 }
  }
}
```

> 'multipleOf': 1 has no effect, because 'type' only allows integers

#### With an integer `type` in a `$ref`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "quantity": { "$ref": "#/$defs/count", "multipleOf": 1 }
  },
  "$defs": {
    "count": { "type": "integer", "minimum": 1 }
  }
}
```

> 'multipleOf': 1 has no effect, because 'type' in '$ref' only allows integers

### Not reported

#### `"type": "integer"` on its own

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "quantity": { "type": "integer" }
  }
}
```

#### A `multipleOf` that allows other numbers

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "price": { "type": "number", "multipleOf": 0.01 }
  }
}
```
