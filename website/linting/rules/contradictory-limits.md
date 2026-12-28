# `contradictory-limits`

In `recommended`, as a warning.

A lower limit above its upper limit, so no value of the type they limit
is valid. Values of other types are still valid, which means the schema
doesn't reject everything, but it's rarely what's meant.

It checks these limits:

- **Numbers.** The tightest of `minimum` and `exclusiveMinimum` against
  the tightest of `maximum` and `exclusiveMaximum`. This works both in
  draft-04, where `exclusiveMinimum` and `exclusiveMaximum` are booleans,
  and in later drafts, where they're numbers. Equal limits are reported if
  either one is exclusive.
- **Numbers with `type: "integer"` or `multipleOf`.** There has to be an
  integer, or a multiple, that the limits allow. If the limits are for a
  fraction, like a probability, `type` probably needs to be `"number"`.
- **Strings, arrays, and objects.** `minLength` and `maxLength`,
  `minItems` and `maxItems`, and `minProperties` and `maxProperties`.
- **`minItems` and the items that are allowed.** `items: false`, or
  `additionalItems: false` in older drafts, limits an array to the items
  that `prefixItems` or an `items` array describes. `unevaluatedItems` isn't
  checked, because which items it applies to depends on the array.
- **`minProperties` and the properties that are allowed.**
  `additionalProperties: false` limits an object to the names in
  `properties`, except any that are `false`. Names that `patternProperties`
  allows have no limit, so the rule doesn't report a schema with those.
  `unevaluatedProperties` isn't checked, for the same reason as
  `unevaluatedItems`.
- **More required properties than `maxProperties` allows.** It counts the
  distinct properties that are required, from `required` and from any
  other keyword that requires properties, like v1's `requireAllExcept`. To
  those it adds what `dependentRequired` and `dependencies` require for
  them, and what schemas that have to pass require, such as `allOf`,
  `$ref`, and dependent schemas. There's a message on `maxProperties`, and
  one on each keyword in the schema that requires some of the properties,
  naming the others.
- **`minContains` and `maxContains`** when there's a `contains`. Without
  `contains` they have no effect, which
  `min-max-contains-without-contains` reports.

The limits come from the schema and from the schemas that have to pass
with it, like the ones in `allOf` and the one `$ref` refers to. When a
limit comes from one of those, the message names it by the keyword that
applies it, like `'maximum' in '$ref'`. Limits in `not` and
`if`/`then`/`else` don't count, because those schemas don't always have to
pass.

Each schema in `anyOf` and `oneOf` is checked too, together with what has to
pass alongside it. If their limits contradict each other, no value of that
type matches that schema, even though it might match others. The message says
which schema it is, like `'anyOf/0'` for the first one in `anyOf`.

The rule doesn't compare limits in different subschemas,
like two schemas in `properties`. It has no options.

## Examples

### Reported

#### Minimum greater than maximum

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "minimum": 10,
  "maximum": 5
}
```

> 'minimum' is greater than 'maximum', so no number is valid

#### Equal limits where one is exclusive

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "exclusiveMinimum": 5,
  "maximum": 5
}
```

> 'exclusiveMinimum' is equal to 'maximum', so no number is valid

#### Exclusive limits

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "exclusiveMinimum": 100,
  "exclusiveMaximum": 50
}
```

> 'exclusiveMinimum' is greater than 'exclusiveMaximum', so no number is valid

#### A limit in a schema that has to pass

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "minimum": 5,
  "$ref": "#/$defs/small",
  "$defs": {
    "small": { "maximum": 3 }
  }
}
```

> 'minimum' is greater than 'maximum' in '$ref', so no number is valid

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

#### Equal inclusive limits allow one number

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "minimum": 5,
  "maximum": 5
}
```

#### The tightest limits are compared

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "minimum": 1,
  "exclusiveMinimum": 0,
  "maximum": 6
}
```

#### A limit in a schema that doesn't have to pass

A quantity has to be at least 5 only if the order is wholesale.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "wholesale": { "type": "boolean" },
    "quantity": { "type": "integer", "maximum": 100 }
  },
  "required": ["wholesale"],
  "if": {
    "properties": { "wholesale": { "const": true } }
  },
  "then": {
    "properties": { "quantity": { "minimum": 5 } }
  }
}
```
