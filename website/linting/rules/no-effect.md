# `no-effect`

In `recommended`, as a warning.

A keyword or schema you could remove without changing what the schema allows
or what it annotates. It's often unfinished, like `"then": {}`, or left over,
like `"required": []`. Finish it, or remove it.

These have no effect:

- A keyword whose value is the same as leaving it out, like `properties: {}`,
  `minLength: 0`, `uniqueItems: false`, or `minContains: 1`.
- A keyword that allows every property or item that other keywords don't
  cover, like `additionalProperties: true` or `items: {}`. Leaving it out allows
  the same values. If you wrote it to say that other properties or items are
  expected, say what they are with a `type` or a `description` instead.
- An empty schema that a value has to pass, either always or on a condition.
  That's one in `allOf`, `then`, `else`, `dependentSchemas`, or `dependencies`,
  or in v1's `conditional` or `propertyDependencies`.

An empty schema is `true`, `{}`, a schema with nothing but `$comment`, or one
whose keywords have no effect. A reference to an empty schema counts too, even
if it's in another document. If something with no effect contains something
else with no effect, only the outer one is reported.

These do have an effect, so they aren't reported:

- An empty schema in `anyOf`, `oneOf`, `not`, or `if`, because it decides
  what's valid.
- A schema with annotations, like `description`.
- A keyword that defines properties or items for an `unevaluatedProperties` or
  `unevaluatedItems` that applies to the same value.
- The only keyword that defines a required property, like
  `properties: { "name": true }` if `name` is required. It says that any value
  is meant, which is what
  [`required-property-not-defined`](required-property-not-defined.md) asks for.
- A keyword or schema that a reference refers to, or that has an `$id`, an
  `$anchor`, or a `$dynamicAnchor` in it. A reference would break without it.

At the root of a document or in a definition, `properties: { "name": true }`
isn't reported either, because a schema in another document could use it with
`unevaluatedProperties`.

Other rules report a keyword that has no effect because of the keywords around
it, like [`then-else-without-if`](then-else-without-if.md) and
[`unevaluated-without-effect`](unevaluated-without-effect.md).
[`unknown-keyword`](unknown-keyword.md) reports unknown keywords, and
[`empty-array`](empty-array.md) reports an empty array that the specs don't
allow, like `allOf: []`. It has no options.

## Examples

### Reported

#### Keywords that are the same as leaving them out

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string", "minLength": 0 },
    "tags": {
      "type": "array",
      "items": { "type": "string" },
      "uniqueItems": false
    }
  },
  "required": []
}
```

> 'minLength' has no effect
>
> 'uniqueItems' has no effect
>
> 'required' has no effect

#### `additionalProperties: true`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  },
  "additionalProperties": true
}
```

> 'additionalProperties' has no effect

#### An empty `then`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" },
    "state": { "type": "string" }
  },
  "if": {
    "properties": { "country": { "const": "US" } },
    "required": ["country"]
  },
  "then": {}
}
```

> 'then' has no effect

#### An empty schema in `allOf`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "allOf": [
    { "$ref": "#/$defs/address" },
    {}
  ],
  "$defs": {
    "address": {
      "properties": { "country": { "type": "string" } }
    }
  }
}
```

> This schema has no effect, because every value is valid against it

#### An empty schema in `dependentSchemas`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "card": { "type": "string" },
    "billingAddress": { "type": "string" },
    "coupon": { "type": "string" }
  },
  "dependentSchemas": {
    "card": { "required": ["billingAddress"] },
    "coupon": {}
  }
}
```

> This schema has no effect, because every value is valid against it

#### A reference to an empty schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" },
    "state": { "type": "string" }
  },
  "if": {
    "properties": { "country": { "const": "US" } },
    "required": ["country"]
  },
  "then": { "$ref": "#/$defs/usAddress" },
  "$defs": { "usAddress": {} }
}
```

> 'then' has no effect

### Not reported

#### A `then` that checks something

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" },
    "state": { "type": "string" }
  },
  "if": {
    "properties": { "country": { "const": "US" } },
    "required": ["country"]
  },
  "then": { "required": ["state"] }
}
```

#### A `then` with only annotations

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" },
    "state": { "type": "string" }
  },
  "if": {
    "properties": { "country": { "const": "US" } },
    "required": ["country"]
  },
  "then": { "description": "An address in the United States" }
}
```

#### An empty schema in `anyOf`

This one means any value is valid, so removing it would change the schema.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "string",
  "anyOf": [{ "minLength": 1 }, {}]
}
```

#### `additionalProperties: true` with `unevaluatedProperties`

Here, other properties are only allowed when `kind` is `"open"`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "kind": { "enum": ["strict", "open"] }
  },
  "if": {
    "properties": { "kind": { "const": "open" } },
    "required": ["kind"]
  },
  "then": { "additionalProperties": true },
  "unevaluatedProperties": false
}
```

#### A required property that can have any value

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "setting": {
      "type": "object",
      "properties": { "value": true },
      "required": ["value"]
    }
  }
}
```
