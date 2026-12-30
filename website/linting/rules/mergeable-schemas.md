# `mergeable-schemas`

In `recommended`, as a warning.

A schema in `allOf` that doesn't need to be there, because its keywords can be moved
into the schema the `allOf` is in without changing what's valid. The only schema in an
`anyOf` or `oneOf` is reported too, because it means the same as `allOf` with that
schema.

Move its keywords out, and remove the `allOf` if it's empty. If a keyword is already
there, combine the two:

- **Arrays, like `required`:** join them.
- **Objects, like `properties`:** put what's in both in one object. If both have the
  same name with different values, the schema isn't reported.
- **The same value in both:** keep one of them.

If you compose schemas in `allOf` because you find it clearer, turn the rule off.

These aren't reported:

- **A schema whose keywords would mean something else:** some keywords depend on the
  ones next to them, like `additionalProperties` on `properties`, or `then` on `if`.
- **A schema with a keyword that's already there and can't be combined:** for example,
  a schema can only have one `$ref`, and combining two `anyOf`s would allow more.
- **Schemas that can each be moved, but not together:** for example, if two schemas in
  `allOf` each have an `if`, you could move either one, but the other would still need
  the `allOf`.
- **A schema that a reference needs:** it has an `$id` or an `$anchor`, it has
  definitions, or a `$ref` refers to it or to something in it. Moving it would break
  the reference.
- **A schema with `unevaluatedProperties` or `unevaluatedItems`:** what they apply to
  depends on the other keywords in the schema they're in.
- **An empty schema, or `true` or `false`:** there aren't any keywords to move. See
  [`no-effect`](no-effect.md) and [`keyword-allows-nothing`](keyword-allows-nothing.md).

The rule applies to every dialect. In draft-04 through draft-07, `$ref` replaces the
keywords next to it, so a schema with a `$ref` is only reported if it's the only schema
in `allOf` and there's nothing next to the `allOf`. Then it can replace the schema the
`allOf` is in. The rule has no options.

## Examples

### Reported

#### A `$ref` that doesn't need `allOf`

In draft-07, `description` would be ignored next to `$ref`, so `allOf` was needed. Since
2019-09, it isn't.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "shipping": {
      "description": "Where to send the order",
      "allOf": [{ "$ref": "#/$defs/address" }]
    }
  },
  "$defs": {
    "address": {
      "type": "object",
      "properties": {
        "city": { "type": "string" }
      }
    }
  }
}
```

> This schema's keywords can be moved into the schema 'allOf' is in

#### Keywords that can be combined

`properties` can be merged, and `required` can be moved.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  },
  "allOf": [
    {
      "properties": {
        "email": { "type": "string" }
      },
      "required": ["email"]
    }
  ]
}
```

> This schema's keywords can be moved into the schema 'allOf' is in

#### `oneOf` with one schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "id": {
      "oneOf": [{ "type": "string", "minLength": 5 }]
    }
  }
}
```

> This schema's keywords can be moved into the schema 'oneOf' is in

#### A draft-07 `$ref` with nothing next to `allOf`

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "shipping": {
      "allOf": [{ "$ref": "#/definitions/address" }]
    }
  },
  "definitions": {
    "address": {
      "type": "object",
      "properties": {
        "city": { "type": "string" }
      }
    }
  }
}
```

> This schema can replace the schema 'allOf' is in

### Not reported

#### More than one condition

A schema can only have one `if`, so each condition needs its own schema.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "card": { "type": "string" },
    "cvv": { "type": "string" },
    "coupon": { "type": "string" },
    "email": { "type": "string" }
  },
  "allOf": [
    {
      "if": { "required": ["card"] },
      "then": { "required": ["cvv"] }
    },
    {
      "if": { "required": ["coupon"] },
      "then": { "required": ["email"] }
    }
  ]
}
```

#### More than one `$ref`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "allOf": [
    { "$ref": "#/$defs/person" },
    { "$ref": "#/$defs/contact" }
  ],
  "$defs": {
    "person": {
      "type": "object",
      "properties": {
        "name": { "type": "string" }
      }
    },
    "contact": {
      "type": "object",
      "properties": {
        "email": { "type": "string" }
      }
    }
  }
}
```

#### A keyword that depends on the ones next to it

In `allOf`, `additionalProperties` limits the length of every property, including `name`.
Next to `properties`, it wouldn't apply to `name` anymore.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  },
  "allOf": [
    { "additionalProperties": { "type": "string", "maxLength": 20 } }
  ]
}
```
