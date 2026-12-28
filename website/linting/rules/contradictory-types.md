# `contradictory-types`

In `recommended`, as a warning.

Two `type` keywords that apply to the same value but have no type in common,
so nothing is valid. It often means a `$ref` refers to the wrong schema. Fix
the reference, or change one of the types so they overlap.

The types come from the schema and from the schemas that have to pass with it,
like the ones in `allOf` and the one `$ref` refers to. When a type comes from
one of those, the message names the keyword that applies it, like
`'type' in '$ref'`. Types in `not` and `if`/`then`/`else` don't count, because
those schemas don't always have to pass.

Each schema in `anyOf` and `oneOf` is checked too, together with what has to
pass alongside it. If they contradict each other, that schema never matches,
even though others might. The message says which one it is, like `'oneOf/0'`
for the first schema in `oneOf`.

The rule also checks a property's types, from every schema that applies to it.
That finds an attempt to override a property's `type`. Schemas can't do that,
because a value has to be valid against all of them. If the property is
optional, objects without it are still valid, but the property never is. The
rule doesn't check the types of items, or of a property's own properties.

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

#### A property with another type

This tries to override `id`, but `id` has to be both a string and an integer.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "#/$defs/user",
  "properties": {
    "id": { "type": "integer" }
  },
  "$defs": {
    "user": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "name": { "type": "string" }
      },
      "required": ["id"]
    }
  }
}
```

> 'properties' in '$ref' allows only strings for 'id', but 'properties' allows only integers, so no object is valid

#### A schema in `oneOf` that never matches

The value has to be a string, but `target` is an object, so only the second
schema ever matches. The reference is probably to the wrong `target`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "string",
  "oneOf": [
    { "$ref": "#/$defs/target" },
    { "$ref": "#/$defs/binding" }
  ],
  "$defs": {
    "target": {
      "type": "object",
      "properties": {
        "viewId": { "type": "string" }
      }
    },
    "binding": { "type": "string", "pattern": "^\\{.*\\}$" }
  }
}
```

> 'type' allows only strings, but 'type' in 'oneOf/0' allows only objects, so 'oneOf/0' never matches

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
