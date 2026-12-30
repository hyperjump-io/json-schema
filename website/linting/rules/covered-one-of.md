# `covered-one-of`

In `recommended`, as a warning.

A schema in `oneOf` that allows nothing another schema in it doesn't. A value
that matches it matches both, but `oneOf` needs exactly one schema to match, so
every value the schema allows is rejected.

How to fix it depends on what was meant:

- **It's fine for a value to match both:** use `anyOf` instead.
- **Each schema is for different values:** change the other schema so it doesn't
  allow the values this one is for.
- **It's a copy:** remove it, or change it if it was meant to be different.

Schemas are compared by what they mean, as far as that's known without trying
values. So the rule doesn't find every schema like this, but a value that matches
one it reports always fails.
[`redundant-all-of-any-of-schemas`](redundant-all-of-any-of-schemas.md) lists what
can be compared.

A copy doesn't have to be written the same way. For example, `"type": "string"` is
the same as `"type": ["string"]`, and the order of the keywords doesn't matter. If
two schemas allow the same values, only the later one is reported.

A schema that allows nothing, like `false`, isn't reported, because it has no values
to fail.

The rule applies to every dialect. It has no options.

## Examples

### Reported

#### `integer` next to `number`

Every integer matches both schemas, so only numbers with a fraction are valid.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "price": {
      "oneOf": [
        { "type": "integer" },
        { "type": "number" }
      ]
    }
  }
}
```

> A value this schema matches always fails 'oneOf', because 'oneOf/1' matches it too

#### Known values next to their type

This is meant to suggest some sizes and allow any other string, but it rejects the
sizes it suggests.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "size": {
      "oneOf": [
        { "type": "string" },
        { "enum": ["small", "large"] }
      ]
    }
  }
}
```

> A value this schema matches always fails 'oneOf', because 'oneOf/0' matches it too

#### An extra required property

An object with `email` and `phone` matches both schemas.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "email": { "type": "string" },
    "phone": { "type": "string" }
  },
  "oneOf": [
    { "required": ["email"] },
    { "required": ["email", "phone"] }
  ]
}
```

> A value this schema matches always fails 'oneOf', because 'oneOf/0' matches it too

#### A copy

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "id": {
      "oneOf": [
        { "type": "string" },
        { "type": "integer" },
        { "type": "string" }
      ]
    }
  }
}
```

> This schema is already in 'oneOf', so a value it matches always fails 'oneOf'

### Not reported

#### Schemas that each allow something the other doesn't

An object with only `email` or only `phone` is valid.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "email": { "type": "string" },
    "phone": { "type": "string" }
  },
  "oneOf": [
    { "required": ["email"] },
    { "required": ["phone"] }
  ]
}
```
