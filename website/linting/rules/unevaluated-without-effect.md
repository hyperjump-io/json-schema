# `unevaluated-without-effect`

In `recommended`, as a warning.

An `unevaluatedProperties` or `unevaluatedItems` that has nothing left to
apply to, because the other keywords in its schema already evaluate every
property or item. It always passes, so it has no effect.

Usually, the keyword that evaluates everything is `additionalProperties`,
`items`, or another `unevaluatedProperties` or `unevaluatedItems`. It can be
next to the keyword or in a schema that always applies, like the ones in
`allOf` and the one `$ref` refers to. In `anyOf`, `oneOf`, or `if`, every
branch has to evaluate everything, because any of them might be the one that
passes.

If the other keyword does what you want, remove this one. If you meant to
allow the properties that `allOf` or `$ref` schemas define, remove
`additionalProperties` instead. It only sees the `properties` and
`patternProperties` next to it, so it applies to those properties too.

The rule applies to 2019-09 and later, which have these keywords, and to custom
dialects that have them, even under another name. It has no options.

A keyword with a schema that allows everything, like
`unevaluatedProperties: true`, can have no effect for that reason too, which
[`no-effect`](no-effect.md) reports.

## Examples

### Reported

#### `additionalProperties` next to `unevaluatedProperties`

This is meant to allow `name` and `email`, but `additionalProperties` rejects
`email`, because it can't see into the `$ref`. Remove `additionalProperties` to
fix it.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "#/$defs/contact",
  "properties": {
    "name": { "type": "string" }
  },
  "additionalProperties": false,
  "unevaluatedProperties": false,
  "$defs": {
    "contact": {
      "type": "object",
      "properties": {
        "email": { "type": "string" }
      }
    }
  }
}
```

> 'unevaluatedProperties' has no effect, because other keywords evaluate every property

#### `additionalProperties` behind a `$ref`

`labels` allows any property that's a string, so there are no unevaluated
properties to reject.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "#/$defs/labels",
  "unevaluatedProperties": false,
  "$defs": {
    "labels": {
      "type": "object",
      "additionalProperties": { "type": "string" }
    }
  }
}
```

> 'unevaluatedProperties' has no effect, because other keywords evaluate every property

#### Every branch of `anyOf`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "anyOf": [
    { "additionalProperties": { "type": "string" } },
    { "additionalProperties": { "type": "number" } }
  ],
  "unevaluatedProperties": false
}
```

> 'unevaluatedProperties' has no effect, because other keywords evaluate every property

#### `items` next to `unevaluatedItems`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "array",
  "prefixItems": [{ "type": "string" }],
  "items": { "type": "number" },
  "unevaluatedItems": false
}
```

> 'unevaluatedItems' has no effect, because other keywords evaluate every item

### Not reported

#### `unevaluatedProperties` without `additionalProperties`

This allows `name` and `email`, and nothing else.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "#/$defs/contact",
  "properties": {
    "name": { "type": "string" }
  },
  "unevaluatedProperties": false,
  "$defs": {
    "contact": {
      "type": "object",
      "properties": {
        "email": { "type": "string" }
      }
    }
  }
}
```

#### Only some branches of `anyOf`

If only the second schema passes, any property but `name` is unevaluated.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "anyOf": [
    { "additionalProperties": { "type": "string" } },
    { "properties": { "name": { "type": "object" } } }
  ],
  "unevaluatedProperties": false
}
```

#### `additionalProperties` outside the `$ref`

`unevaluatedProperties` only sees keywords in its own schema and the schemas it
applies, so `additionalProperties` doesn't change what it does.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "#/$defs/contact",
  "additionalProperties": { "type": "string" },
  "$defs": {
    "contact": {
      "type": "object",
      "properties": {
        "email": { "type": "string" }
      },
      "unevaluatedProperties": false
    }
  }
}
```

#### `prefixItems` without `items`

`unevaluatedItems` applies to every item after the first.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "array",
  "prefixItems": [{ "type": "string" }],
  "unevaluatedItems": false
}
```
