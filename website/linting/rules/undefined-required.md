# `undefined-required`

In `recommended`, as a warning.

A required property that isn't defined in `properties` or `patternProperties`, so it
can have any value. It's often a typo, like `"nmae"` for `"name"`.

If it isn't a typo, add the property to `properties`. If any value is fine, define it
as `true`, or as `{}` in draft-04, to show that it's on purpose.

The rule checks:

- The properties in `required`, even in an `if`, where it only checks that they're
  there
- The properties in `dependentRequired`, or in an array in `dependencies`, and the
  properties they depend on

Any schema that applies to the same object can define the property. For example, a
`required` in an `anyOf` can use the `properties` next to the `anyOf`, or the ones
in the schema a `$ref` refers to. `additionalProperties` and `unevaluatedProperties`
define every property.

These aren't reported:

- **A schema that doesn't define any properties, if it might be used from another
  document:** that's the schema at the root, or one in `$defs`, like
  `{ "required": ["name"] }`. It's probably meant to be combined with a schema that
  does define them.
- **A `required` in a `not`:** the property isn't meant to be there.
- **A schema with a reference that can't be followed, like a `$dynamicRef`:** the
  property might be defined there.

If the property isn't allowed at all, like with `additionalProperties: false`, see
[`contradictory-required`](contradictory-required.md).

The rule applies to every dialect. It has no options.

## Examples

### Reported

#### A typo

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  },
  "required": ["nmae"]
}
```

> 'nmae' isn't defined by 'properties' or 'patternProperties', so it can have any value

#### A property that's missing from `properties`

`email` is defined next to the `anyOf`, but `phone` isn't defined anywhere, so even
`"phone": null` is valid.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "email": { "type": "string" }
  },
  "anyOf": [
    { "required": ["email"] },
    { "required": ["phone"] }
  ]
}
```

> 'phone' isn't defined by 'properties' or 'patternProperties', so it can have any value

#### A typo in `dependentRequired`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "creditCard": { "type": "string" },
    "billingAddress": { "type": "string" }
  },
  "dependentRequired": {
    "creditCard": ["billingAdress"]
  }
}
```

> 'billingAdress' isn't defined by 'properties' or 'patternProperties', so it can have any value

### Not reported

#### A property that's defined in a `$ref`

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
      }
    }
  }
}
```

#### A property that can have any value

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "event": { "type": "string" },
    "payload": true
  },
  "required": ["event", "payload"]
}
```

#### A property that `additionalProperties` defines

Every translation is a string, and there has to be one for `en`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "additionalProperties": { "type": "string" },
  "required": ["en"]
}
```
