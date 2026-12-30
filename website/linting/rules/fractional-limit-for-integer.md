# `fractional-limit-for-integer`

In `recommended`, as a warning.

A `minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum`, or `multipleOf`
that isn't an integer, when the `type` only allows integers. For example,
`"maximum": 7.8` is the same as `"maximum": 7`, because the highest integer it
allows is 7.

If other numbers should be valid, change the `type` to `"number"`. Otherwise, use
the integer in the message, or remove the keyword if the message says that it has
no effect.

Be careful with exclusive limits. `"exclusiveMaximum": 7.8` allows 7, so it's the
same as `"maximum": 7`, not `"exclusiveMaximum": 7`. In draft-04, where
`exclusiveMaximum` is a boolean next to `maximum`, remove the boolean when you
change the limit.

The `type` can be in the same schema, or in one that has to pass wherever the
limit applies, like the one `$ref` refers to, or the one an `anyOf` is in. A limit
in a definition isn't reported because of a `type` next to a `$ref` to it, because
the definition can be used for other numbers too.

The rule applies to every dialect. It has no options.

## Examples

### Reported

#### A limit that isn't an integer

A 12.5% discount isn't valid, so the `type` should probably be `"number"`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "discountPercent": {
      "type": "integer",
      "minimum": 0,
      "maximum": 12.5
    }
  }
}
```

> 'maximum' isn't an integer, but 'type' only allows integers, so it's the same as 12

#### Exclusive limits

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "rating": {
      "type": "integer",
      "exclusiveMinimum": 0.5,
      "exclusiveMaximum": 5.5
    }
  }
}
```

> 'exclusiveMinimum' isn't an integer, but 'type' only allows integers, so it's the same as an inclusive limit of 1
>
> 'exclusiveMaximum' isn't an integer, but 'type' only allows integers, so it's the same as an inclusive limit of 5

#### `multipleOf` that every integer is a multiple of

This is meant for prices with cents, like 9.99, but the `type` doesn't allow them.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "price": { "type": "integer", "multipleOf": 0.01 }
  }
}
```

> 'multipleOf' isn't an integer, but 'type' only allows integers, so it has no effect

#### `multipleOf` that's the same as an integer

The integers that are multiples of 1.5 are 3, 6, 9, and so on.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "integer",
  "multipleOf": 1.5
}
```

> 'multipleOf' isn't an integer, but 'type' only allows integers, so it's the same as 3

#### The `type` in a `$ref`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "quantity": { "$ref": "#/$defs/count", "maximum": 99.9 }
  },
  "$defs": {
    "count": { "type": "integer", "minimum": 1 }
  }
}
```

> 'maximum' isn't an integer, but 'type' in '$ref' only allows integers, so it's the same as 99

### Not reported

#### Integer limits

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "rating": { "type": "integer", "minimum": 1, "maximum": 5 }
  }
}
```

#### A `type` that allows other numbers

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "discountPercent": {
      "type": "number",
      "minimum": 0,
      "maximum": 12.5
    }
  }
}
```
