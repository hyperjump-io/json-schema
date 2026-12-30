# `unconditional-dependency`

In `recommended`, as a warning.

A dependency on a property that's already required. A dependency only applies when
its property is present, and a required property always is, so the dependency
always applies.

- If the property should be optional, take it out of `required`.
- If it should be required, you don't need the dependency. Move the properties it
  requires to `required`, or its schema to `allOf`.

An `if` that only requires properties that are already required is reported too,
because it always passes. It might need to check the property's value instead. If
the `then` should always apply, move what's in it next to the `if`, and remove the
`if`, `then`, and `else`.

The property can be required in the same schema, or in one that has to pass with
it, like the one `$ref` refers to.

For the opposite, a dependency that requires a property that's already required,
see [`required-dependent-property`](required-dependent-property.md).

The rule applies to every dialect. It checks `dependencies` in draft-04 through
draft-07, `dependentRequired` and `dependentSchemas` in 2019-09 and later, and
`if` in draft-07 and later. It has no options.

## Examples

### Reported

#### A dependency on a required property

A `billingAddress` is only meant to be required for orders that are paid by credit
card, but every order needs a `creditCard`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "creditCard": { "type": "string" },
    "billingAddress": { "type": "string" }
  },
  "required": ["creditCard"],
  "dependentRequired": {
    "creditCard": ["billingAddress"]
  }
}
```

> 'creditCard' is required, so this dependency always applies

#### A property that's required by a `$ref`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "#/$defs/payment",
  "properties": {
    "billingAddress": { "type": "string" }
  },
  "dependentRequired": {
    "creditCard": ["billingAddress"]
  },
  "$defs": {
    "payment": {
      "type": "object",
      "properties": {
        "creditCard": { "type": "string" }
      },
      "required": ["creditCard"]
    }
  }
}
```

> 'creditCard' is required, so this dependency always applies

#### An `if` that only requires required properties

This is meant for gifts, but every order has a `gift` property, even if it's
`false`. The `if` needs to check its value.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "gift": { "type": "boolean" },
    "giftMessage": { "type": "string" }
  },
  "required": ["gift"],
  "if": { "required": ["gift"] },
  "then": { "required": ["giftMessage"] }
}
```

> 'gift' is required, so the 'if' schema always passes

### Not reported

#### A dependency on an optional property

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "creditCard": { "type": "string" },
    "billingAddress": { "type": "string" }
  },
  "dependentRequired": {
    "creditCard": ["billingAddress"]
  }
}
```

#### An `if` that checks a required property's value

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "gift": { "type": "boolean" },
    "giftMessage": { "type": "string" }
  },
  "required": ["gift"],
  "if": {
    "properties": { "gift": { "const": true } }
  },
  "then": { "required": ["giftMessage"] }
}
```
