# `required-property-not-allowed`

In `recommended`, as a warning.

A required property that the schema doesn't allow, so no object is valid.
That happens when its schema in `properties` or a matching
`patternProperties` allows nothing, like `false` or
`{ "type": "string", "const": 1 }`, when it's in neither and
`additionalProperties` allows nothing, or when `unevaluatedProperties`
allows nothing and no other keyword could evaluate the property. It's
often a typo in `required` or in `properties`.

It also looks at the schemas that have to pass with the schema, like the
ones in `allOf` and the one `$ref` refers to. A property one of them
requires, or one of them doesn't allow, counts. The message names the
keyword that applies that schema, like `'b' is required in 'allOf'`.
Schemas in `not` and `if`/`then`/`else` don't count, because they don't
always have to pass.

Each schema in `anyOf` and `oneOf` is checked too, together with what has to
pass alongside it. If one requires a property that the other doesn't allow, no
object matches that schema, even though it might match others. The message
says which schema it is, like `'oneOf/0'` for the first one in `oneOf`. It has
no options.

For `unevaluatedProperties`, a property that a schema in `anyOf`, `oneOf`,
`if`/`then`/`else`, or `dependentSchemas` defines isn't reported, because
that schema might evaluate it. The rule reports nothing when it can't tell
what's evaluated, like with `$dynamicRef` or a reference that isn't found.

## Examples

### Reported

#### `additionalProperties: false`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "a": true },
  "additionalProperties": false,
  "required": ["a", "b"]
}
```

> 'b' is required, but 'additionalProperties' doesn't allow it, so no object is valid

#### `unevaluatedProperties: false`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "name": {} },
  "unevaluatedProperties": false,
  "required": ["target"]
}
```

> 'target' is required, but 'unevaluatedProperties' doesn't allow it, so no object is valid

#### False in properties

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "a": false },
  "required": ["a"]
}
```

> 'a' is required, but 'properties' doesn't allow it, so no object is valid

#### False in a matching pattern

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "a": true },
  "patternProperties": { "^a$": false },
  "required": ["a"]
}
```

> 'a' is required, but 'patternProperties' doesn't allow it, so no object is valid

#### A schema that allows nothing

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "required": ["a"],
  "properties": { "a": { "type": "string", "const": 1 } }
}
```

> 'a' is required, but 'properties' doesn't allow it, so no object is valid

#### Required in a schema that has to pass

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "a": true },
  "additionalProperties": false,
  "$ref": "#/$defs/hasB",
  "$defs": {
    "hasB": { "required": ["b"] }
  }
}
```

> 'b' is required in '$ref', but 'additionalProperties' doesn't allow it, so no object is valid

#### Required in a schema in `oneOf`

`phone` isn't in `properties`, so an object with a `phone` is never valid.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "email": { "type": "string" }
  },
  "additionalProperties": false,
  "oneOf": [
    { "required": ["email"] },
    { "required": ["phone"] }
  ]
}
```

> 'phone' is required in 'oneOf/1', but 'additionalProperties' doesn't allow it, so no object matches 'oneOf/1'

### Not reported

#### A pattern allows it

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "patternProperties": { "^b": true },
  "additionalProperties": false,
  "required": ["b"]
}
```

#### Allowed

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "a": {} },
  "additionalProperties": { "type": "string" },
  "required": ["a", "b"]
}
```

#### A schema that might pass evaluates it

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "anyOf": [
    { "properties": { "a": {} } },
    { "properties": { "b": {} } }
  ],
  "unevaluatedProperties": false,
  "required": ["a"]
}
```
