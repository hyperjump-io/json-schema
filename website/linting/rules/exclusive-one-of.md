# `exclusive-one-of`

In `recommended`, as a warning.

A `oneOf` whose schemas can't match the same value, like schemas with different types.
Since at most one of them can match, `anyOf` means the same thing.

`anyOf` asks for less. An implementation that only needs to know whether a value is
valid can stop at the first schema that matches. With `oneOf`, it has to try the rest
to make sure no other schema matches.

Change `oneOf` to `anyOf`. If the schema already has an `anyOf`, put the new one in
`allOf`, so you can have both.

Some people prefer `oneOf` because it tells the reader that the schemas don't overlap.
If you do too, [turn the rule off](../choosing-rules.md).

Schemas are compared by what they mean, as far as that's known without trying values:

- Types
- `const` and `enum` values
- Limits, like `maximum` and `minLength`, when there's a `type`
- The schemas for a required property
- `not`
- References to schemas in the same document

The keywords next to the `oneOf` count too, because they have to pass along with it. For
example, `type` and `required` can be there instead of in each schema.

The rule doesn't find every `oneOf` like this, but `anyOf` means the same as the ones it
reports. If one of the schemas allows nothing another one doesn't,
[`covered-one-of`](covered-one-of.md) reports it instead.

The rule applies to every dialect that has `anyOf`. It has no options.

## Examples

### Reported

#### Different types

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "id": {
      "oneOf": [
        { "type": "string" },
        { "type": "integer" }
      ]
    }
  }
}
```

> No value matches more than one schema in 'oneOf', so 'anyOf' means the same

#### A required property with different values

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "oneOf": [
    {
      "type": "object",
      "properties": {
        "kind": { "const": "circle" },
        "radius": { "type": "number" }
      },
      "required": ["kind", "radius"]
    },
    {
      "type": "object",
      "properties": {
        "kind": { "const": "square" },
        "width": { "type": "number" }
      },
      "required": ["kind", "width"]
    }
  ]
}
```

> No value matches more than one schema in 'oneOf', so 'anyOf' means the same

#### `required` next to `oneOf`

An object without `kind` matches both schemas, but `required` rejects it.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "required": ["kind"],
  "oneOf": [
    {
      "properties": {
        "kind": { "const": "circle" },
        "radius": { "type": "number" }
      }
    },
    {
      "properties": {
        "kind": { "const": "square" },
        "width": { "type": "number" }
      }
    }
  ]
}
```

> The other keywords don't allow a value that matches more than one schema in 'oneOf', so 'anyOf' means the same

#### Limits that don't overlap

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "discount": {
      "oneOf": [
        { "type": "number", "maximum": 10 },
        { "type": "number", "minimum": 50 }
      ]
    }
  }
}
```

> No value matches more than one schema in 'oneOf', so 'anyOf' means the same

### Not reported

#### Schemas that can match the same value

An object with both `email` and `phone` isn't valid. With `anyOf`, it would be.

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

#### A property that isn't required

An object without `kind` matches both schemas, so it isn't valid.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "oneOf": [
    { "properties": { "kind": { "const": "circle" } } },
    { "properties": { "kind": { "const": "square" } } }
  ]
}
```
