# `contradictory-types`

In `recommended`, as a warning.

Two `type` keywords that apply to the same value but have no type in common,
so nothing is valid. It often means a `$ref` refers to the wrong schema. Fix
the reference, or change one of the types so they overlap.

The types come from the schema and from the schemas that have to pass with it,
like the ones in `allOf` and the one `$ref` refers to. When a type comes from
one of those, the message names the keyword that applies it, like
`'type' in '$ref'`. Types in `anyOf`, `oneOf`, `not`, and `if`/`then`/`else`
don't count, because those schemas don't always have to pass.

When a `const` or `enum` has the wrong type, `const-or-enum-value-rejected` or
`const-or-enum-value-for-disallowed-type` reports it instead. It has no
options.

## Examples

### Reported

#### `type` next to a `$ref`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "quantity": {
      "type": "string",
      "$ref": "#/$defs/positiveInteger"
    }
  },
  "$defs": {
    "positiveInteger": { "type": "integer", "minimum": 1 }
  }
}
```

> 'type' allows only strings, but 'type' in '$ref' allows only integers, so nothing is valid

#### Schemas in `allOf`

An address can't be both an object and a string. If either one is fine, use
`anyOf`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "allOf": [
    { "$ref": "#/$defs/address" },
    { "type": "string" }
  ],
  "$defs": {
    "address": {
      "type": "object",
      "properties": {
        "street": { "type": "string" }
      }
    }
  }
}
```

> 'type' in 'allOf' allows only objects, but 'type' in 'allOf' allows only strings, so nothing is valid

### Not reported

#### Types that overlap

An integer is a number, so integers are valid.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "integer",
  "$ref": "#/$defs/positive",
  "$defs": {
    "positive": { "type": "number", "exclusiveMinimum": 0 }
  }
}
```

#### Schemas in `anyOf`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "anyOf": [
    { "type": "string" },
    { "type": "number" }
  ]
}
```
