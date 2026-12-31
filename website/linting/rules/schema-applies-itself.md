# `schema-applies-itself`

In `recommended`, as an error.

A reference that makes a schema apply itself to the same value. Validating never ends,
because each time the schema is applied, it applies itself again.

A schema can refer to itself. In this schema for a folder, each `$ref` goes one level
deeper into the value, so validating ends when there are no more folders:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "folders": {
      "type": "array",
      "items": { "$ref": "#" }
    }
  }
}
```

If the `$ref` were in `allOf` instead, it would check the same folder again, and then
again, without end.

To fix it, change the reference to the schema you meant. If you're describing a tree,
move the reference into the keyword for the part of the value that repeats, like
`properties` or `items`.

If the schema always applies itself, it can't be compiled, and you get an
[error](../../guides/loading-schemas.md#when-a-schema-cant-be-loaded). If it only does
for some values, it compiles, and validating one of those values throws an error.

These aren't reported:

- **A schema that applies itself to a property or an item:** it ends when the value does.
- **A schema that applies itself with `$dynamicRef`:** what a `$dynamicRef` applies isn't
  known until a value is validated. If it never ends, validating throws an error.

The rule applies to every dialect. It has no options.

## Examples

### Reported

#### A reference to the schema it's in

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "address": { "$ref": "#/$defs/address" }
  },
  "$defs": {
    "address": {
      "type": "object",
      "$ref": "#/$defs/address"
    }
  }
}
```

> This reference makes a schema apply itself to the same value, so validating never ends

#### Only for some values

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "if": { "required": ["children"] },
  "then": { "$ref": "#" }
}
```

> This reference can make a schema apply itself to the same value, and validating never ends when it does

#### References that lead back to each other in draft-07

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "shipping": { "$ref": "#/definitions/address" }
  },
  "definitions": {
    "address": { "$ref": "#/definitions/location" },
    "location": { "$ref": "#/definitions/address" }
  }
}
```

> This reference makes a schema apply itself to the same value, so validating never ends

### Not reported

#### A schema that applies itself to items

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "children": {
      "type": "array",
      "items": { "$ref": "#" }
    }
  }
}
```
