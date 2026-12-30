# `contradictory-limits`

In `recommended`, as a warning.

Limits that can't all be met, like a `minimum` that's greater than the `maximum`.
No value of the type they limit is valid. If the schema doesn't have a `type`,
values of other types still are.

To fix it, look for limits that are swapped or have a typo. If one of them comes
from a `$ref`, it might refer to the wrong schema.

## What's checked

| Type | Contradictions |
| --- | --- |
| Number | `minimum` or `exclusiveMinimum` with `maximum` or `exclusiveMaximum`, or no integer or `multipleOf` multiple between them |
| String | `minLength` with `maxLength` |
| Array | `minItems` with `maxItems`, `minContains` with `maxContains`, or `minItems` or `contains` with fewer items allowed than they need |
| Object | `minProperties` with `maxProperties`, `minProperties` with fewer properties allowed than it needs, or more required properties than `maxProperties` allows |

`items: false` and `additionalProperties: false` count as limits too. They only
allow the items in `prefixItems` and the properties in `properties`.

If no integer is between the limits, and they're for a fraction, like a
probability, the `type` probably needs to be `"number"`.

The limits can be in the same schema, or in schemas that have to pass together,
like the ones in `allOf` and the one `$ref` refers to. When a limit comes from one
of those, the message names the keyword that applies it, like
`'maximum' in '$ref'`.

Each schema in `anyOf` and `oneOf` is checked too, together with what has to pass
alongside it. If their limits contradict each other, that schema never matches a
value of that type, even though others might. The message says which one it is,
like `'anyOf/0'` for the first schema in `anyOf`.

These aren't checked:

- Limits in `not` and `if`/`then`/`else`, because those schemas don't always have
  to pass
- `unevaluatedItems` and `unevaluatedProperties`, because what they apply to
  depends on the value
- `additionalProperties: false` next to a `patternProperties` that allows
  properties, because any number of names can match a pattern
- `minContains` and `maxContains` without `contains`, because they have no effect.
  [`min-max-contains-without-contains`](min-max-contains-without-contains.md)
  reports them.

The rule applies to every dialect. It has no options.

## Examples

### Reported

#### `minimum` greater than `maximum`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "rating": { "type": "integer", "minimum": 5, "maximum": 1 }
  }
}
```

> 'minimum' is greater than 'maximum', so no number is valid

#### Equal limits where one is exclusive

`exclusiveMinimum` doesn't allow 100, and `maximum` doesn't allow anything higher.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "number",
  "exclusiveMinimum": 100,
  "maximum": 100
}
```

> 'exclusiveMinimum' is equal to 'maximum', so no number is valid

#### A limit from a `$ref`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "description": { "$ref": "#/$defs/shortText", "minLength": 100 }
  },
  "$defs": {
    "shortText": { "type": "string", "maxLength": 50 }
  }
}
```

> 'minLength' is greater than 'maxLength' in '$ref', so no string is valid

#### Limits with no integer between them

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Probability",
  "type": "integer",
  "exclusiveMinimum": 0,
  "exclusiveMaximum": 1
}
```

> No integer is between 'exclusiveMinimum' and 'exclusiveMaximum', so no integer is valid

#### Limits with no multiple between them

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "number",
  "multipleOf": 10,
  "minimum": 1,
  "maximum": 9
}
```

> No multiple of 10 is between 'minimum' and 'maximum', so no number is valid

#### `minItems` with `items: false`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "array",
  "prefixItems": [
    { "type": "number", "title": "Latitude" },
    { "type": "number", "title": "Longitude" }
  ],
  "items": false,
  "minItems": 3
}
```

> 'minItems' is 3, but 'items' allows at most 2 items, so no array is valid

#### `minContains` greater than `maxItems`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "array",
  "contains": { "const": "admin" },
  "minContains": 2,
  "maxItems": 1
}
```

> 'minContains' requires at least 2 matching items, but 'maxItems' allows at most 1, so no array is valid

#### More required properties than `maxProperties` allows

There's a message on `maxProperties` and one on `required`, because either one
could be the mistake.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "email": { "type": "string" },
    "phone": { "type": "string" }
  },
  "required": ["email", "phone"],
  "maxProperties": 1
}
```

> 'required' requires 2 properties, but 'maxProperties' allows at most 1, so no object is valid
>
> 2 properties are required, but 'maxProperties' allows at most 1, so no object is valid

#### `minProperties` with `additionalProperties: false`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "email": { "type": "string" },
    "phone": { "type": "string" }
  },
  "additionalProperties": false,
  "minProperties": 3
}
```

> 'minProperties' is 3, but 'additionalProperties' allows at most 2 properties, so no object is valid

#### A limit that a schema in `anyOf` contradicts

An array with 1 or 2 items is never valid, because `minItems` requires 3.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "array",
  "minItems": 3,
  "anyOf": [
    { "maxItems": 2 },
    { "items": { "type": "string" } }
  ]
}
```

> 'minItems' is greater than 'maxItems' in 'anyOf/0', so no array matches 'anyOf/0'

### Not reported

#### Limits that allow some values

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "rating": { "type": "integer", "minimum": 1, "maximum": 5 }
  }
}
```

#### Limits that never apply to the same value

A gift can have at most 3 items, and any other order needs at least 5.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "gift": { "type": "boolean" },
    "quantity": { "type": "integer" }
  },
  "required": ["gift"],
  "if": {
    "properties": { "gift": { "const": true } }
  },
  "then": {
    "properties": {
      "quantity": { "type": "integer", "maximum": 3 }
    }
  },
  "else": {
    "properties": {
      "quantity": { "type": "integer", "minimum": 5 }
    }
  }
}
```
