# `contradictory-required`

In `recommended`, as a warning.

A required property that another keyword doesn't allow, so no object is valid.

It's usually a typo in `required` or `properties`, or a property that's missing from
`properties`. If the property is defined in another schema, like one that `$ref`
refers to, `additionalProperties: false` doesn't see it. Use
`unevaluatedProperties: false` instead.

A property isn't allowed if:

- Its schema in `properties` or `patternProperties` allows nothing, like `false`
- It isn't in either of those, and there's an `additionalProperties: false`
- No keyword evaluates it, and there's an `unevaluatedProperties: false`
- Its name isn't valid against `propertyNames`

If the property is only required sometimes, objects can still be valid when it isn't.
The rule checks:

- **Dependencies, like `dependentRequired`:** no valid object has the property that's
  depended on.
- **Schemas in `then`, `else`, `anyOf`, and `oneOf`:** no object matches that schema.

A `then` that doesn't allow a property that's required outside it isn't reported,
because that can be on purpose, to forbid what the `if` matches. The same goes for
`else` and `dependentSchemas`.

The property can also be required or not allowed in a schema that has to pass with
this one, like the ones in `allOf` and the one `$ref` refers to. The message says
which keyword it's from, like `'additionalProperties' in '$ref'`.

The rule applies to every dialect. `unevaluatedProperties` is in 2019-09 and later,
and `propertyNames` is in draft-06 and later. It has no options.

## Examples

### Reported

#### A typo

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "firstName": { "type": "string" },
    "lastName": { "type": "string" }
  },
  "required": ["firstName", "lastname"],
  "additionalProperties": false
}
```

> 'lastname' is required, but 'additionalProperties' doesn't allow it, so no object is valid

#### A property that's defined in a `$ref`

`additionalProperties` only sees the `properties` next to it, so it doesn't allow
the `name` that `person` requires.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "#/$defs/person",
  "properties": {
    "employeeId": { "type": "string" }
  },
  "additionalProperties": false,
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

> 'name' is required in '$ref', but 'additionalProperties' doesn't allow it, so no object is valid

#### A dependency

`billingAddress` is missing from `properties`, so an object with a `creditCard` is
never valid.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "creditCard": { "type": "string" }
  },
  "additionalProperties": false,
  "dependentRequired": {
    "creditCard": ["billingAddress"]
  }
}
```

> 'creditCard' requires 'billingAddress', but 'additionalProperties' doesn't allow it, so no valid object has 'creditCard'

#### A property that's defined in `then`

`additionalProperties` doesn't see what `then` defines either.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "gift": { "type": "boolean" }
  },
  "required": ["gift"],
  "additionalProperties": false,
  "if": {
    "properties": { "gift": { "const": true } }
  },
  "then": {
    "properties": {
      "giftMessage": { "type": "string" }
    },
    "required": ["giftMessage"]
  }
}
```

> 'giftMessage' is required in 'then', but 'additionalProperties' doesn't allow it, so no object matches 'then'

#### A schema in `oneOf`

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

#### A name that `propertyNames` doesn't allow

The `pattern` doesn't allow underscores.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "user_id": { "type": "string" }
  },
  "propertyNames": { "pattern": "^[a-z]+$" },
  "required": ["user_id"]
}
```

> 'user_id' is required, but 'propertyNames' doesn't allow it, so no object is valid

### Not reported

#### `unevaluatedProperties` with a `$ref`

`unevaluatedProperties` sees that `person` defines `name`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "#/$defs/person",
  "properties": {
    "employeeId": { "type": "string" }
  },
  "unevaluatedProperties": false,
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

#### A property that matches a pattern

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "patternProperties": {
    "^x-": { "type": "string" }
  },
  "required": ["x-version"],
  "additionalProperties": false
}
```
