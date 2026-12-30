# `redundant-required`

In `recommended`, as a warning.

A property that's required again where it's already required. For example, if
`required` has `email`, a `then` that requires `email` does nothing.

To fix it, take the property out of the place that's reported. If it was only meant
to be required sometimes, take it out of the `required` that always applies
instead.

These are reported if the property is already required:

- A property in `dependentRequired`, or in an array in `dependencies`
- A property in the `required` of a schema in `dependentSchemas`, `dependencies`,
  `then`, `else`, `allOf`, `anyOf`, or `oneOf`
- A property in `required` when the schema a `$ref` refers to requires it

A dependency that requires the property it depends on is reported too, because that
property is always present when the dependency applies.

An `if` can require a property that's already required, because that doesn't change
what it checks. If that's all the `if` does, or a dependency is on a property that's
already required, see [`unconditional-dependency`](unconditional-dependency.md).

The rule applies to every dialect. It has no options.

## Examples

### Reported

#### A dependency that requires a required property

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "creditCard": { "type": "string" },
    "billingAddress": { "type": "string" }
  },
  "required": ["name"],
  "dependentRequired": {
    "creditCard": ["name", "billingAddress"]
  }
}
```

> 'name' is already required, so requiring it here has no effect

#### An `anyOf` that always passes

This looks like it requires an `email` or a `phone`. But every object has an
`email`, so the `anyOf` always passes. If a `phone` is enough, take `email` out of
the first `required`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "email": { "type": "string" },
    "phone": { "type": "string" }
  },
  "required": ["name", "email"],
  "anyOf": [
    { "required": ["email"] },
    { "required": ["phone"] }
  ]
}
```

> 'email' is already required, so requiring it here has no effect

#### A `then` that requires a required property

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
  "then": { "required": ["gift", "giftMessage"] }
}
```

> 'gift' is already required, so requiring it here has no effect

#### A property that's required by a `$ref`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "#/$defs/person",
  "properties": {
    "employeeId": { "type": "string" }
  },
  "required": ["name", "employeeId"],
  "$defs": {
    "person": {
      "type": "object",
      "properties": {
        "name": { "type": "string" }
      },
      "required": ["name"]
    }
  }
}
```

> 'name' is already required by '$ref', so requiring it here has no effect

#### A property that depends on itself

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "creditCard": { "type": "string" },
    "billingAddress": { "type": "string" }
  },
  "dependentRequired": {
    "creditCard": ["creditCard", "billingAddress"]
  }
}
```

> 'creditCard' is always present here, so requiring it has no effect

### Not reported

#### Requiring one property or another

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "email": { "type": "string" },
    "phone": { "type": "string" }
  },
  "required": ["name"],
  "anyOf": [
    { "required": ["email"] },
    { "required": ["phone"] }
  ]
}
```

#### An `if` that requires the property it checks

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
    "properties": { "gift": { "const": true } },
    "required": ["gift"]
  },
  "then": { "required": ["giftMessage"] }
}
```
