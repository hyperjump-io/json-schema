# `contradictory-not`

In `recommended`, as a warning.

A `not` that rejects everything the other keywords allow, so nothing is valid.
It often comes from trying to undo something, like a property that a `$ref`
requires. A schema can only add constraints to the ones it refers to, so move
what the schemas have in common to its own schema, and refer to that instead.

The other keywords include the ones in schemas that have to pass with the
schema, like the ones in `allOf` and the one `$ref` refers to. When a keyword
comes from one of those, the message names the keyword that applies it, like
`'required' in '$ref'`.

Each schema in `anyOf` and `oneOf` is checked too, together with what has to
pass alongside it. If a `not` on either side rejects everything the rest
allows, that schema never matches, even though others might. The message says
which schema it is, like `'oneOf/0'` for the first one in `oneOf`.

It only reports what it can be sure of, so it doesn't notice that a `pattern`
matches everything another `pattern` does, for example. It has no options.

## Examples

### Reported

#### `not` to undo what `$ref` requires

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "#/$defs/user",
  "not": { "required": ["id"] },
  "$defs": {
    "user": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "name": { "type": "string" }
      },
      "required": ["id", "name"]
    }
  }
}
```

> 'not' rejects everything that 'required' in '$ref' allows, so nothing is valid

#### More than one keyword

Neither `type` nor `required` is enough on its own to contradict this `not`,
but together they are.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "id": { "type": "string" }
  },
  "required": ["id"],
  "not": { "type": "object", "required": ["id"] }
}
```

> 'not' rejects everything the other keywords allow, so nothing is valid

#### `not` that rejects a schema in `oneOf`

An object can't have a `coupon`, so the second schema never matches.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "card": { "type": "string" },
    "coupon": { "type": "string" }
  },
  "not": { "required": ["coupon"] },
  "oneOf": [
    { "required": ["card"] },
    { "required": ["coupon"] }
  ]
}
```

> 'not' rejects everything that 'required' in 'oneOf/1' allows, so 'oneOf/1' never matches

### Not reported

#### A schema for what's in common

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "#/$defs/newUser",
  "required": ["id"],
  "$defs": {
    "newUser": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "name": { "type": "string" }
      },
      "required": ["name"]
    }
  }
}
```

#### `not` that rejects only some values

An object can have `email` or `phone`, but not both.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "email": { "type": "string" },
    "phone": { "type": "string" }
  },
  "not": { "required": ["email", "phone"] }
}
```
