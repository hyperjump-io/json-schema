# `impossible-property`

In `recommended`, as a warning.

A property that no valid object can have, because an object with it needs more
properties than `maxProperties` allows. For example, if `maxProperties` is 2 and
two properties are required, there's never room for a third. Objects without the
property are still valid.

To fix it, raise `maxProperties`, require fewer properties, or remove the property.

The properties an object needs come from `required`, from dependencies like
`dependentRequired`, and from schemas that apply to the same object, like the one
`$ref` refers to. The `maxProperties` can be in one of those schemas too.

The same message is on `maxProperties` and on the property in each keyword that
names it, like `properties` or `dependentRequired`, because any of them could be
the mistake.

If the required properties alone are more than `maxProperties` allows, no object is
valid, and [`contradictory-limits`](contradictory-limits.md) reports that instead.

The rule applies to every dialect. It has no options.

## Examples

### Reported

#### No room for an optional property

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
  "maxProperties": 2
}
```

> An object with 'phone' needs 3 properties, but 'maxProperties' allows at most 2, so no valid object has 'phone'
>
> An object with 'phone' needs 3 properties, but 'maxProperties' allows at most 2, so no valid object has 'phone'

#### A dependency that needs too many properties

`creditCard` is in two keywords, so there are three messages.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "creditCard": { "type": "string" },
    "expirationDate": { "type": "string" },
    "billingAddress": { "type": "string" }
  },
  "dependentRequired": {
    "creditCard": ["expirationDate", "billingAddress"]
  },
  "maxProperties": 2
}
```

> An object with 'creditCard' needs 3 properties, but 'maxProperties' allows at most 2, so no valid object has 'creditCard'
>
> An object with 'creditCard' needs 3 properties, but 'maxProperties' allows at most 2, so no valid object has 'creditCard'
>
> An object with 'creditCard' needs 3 properties, but 'maxProperties' allows at most 2, so no valid object has 'creditCard'

#### `maxProperties` in a `$ref`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "#/$defs/singleProperty",
  "properties": {
    "email": { "type": "string" },
    "phone": { "type": "string" }
  },
  "required": ["email"],
  "$defs": {
    "singleProperty": { "type": "object", "maxProperties": 1 }
  }
}
```

> An object with 'phone' needs 2 properties, but 'maxProperties' in '$ref' allows at most 1, so no valid object has 'phone'
>
> An object with 'phone' needs 2 properties, but 'maxProperties' in '$ref' allows at most 1, so no valid object has 'phone'

### Not reported

#### Room for one of the optional properties

An object can have an `email` or a `phone`, but not both.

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
  "maxProperties": 2
}
```

#### A dependency with enough room

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "creditCard": { "type": "string" },
    "expirationDate": { "type": "string" },
    "billingAddress": { "type": "string" }
  },
  "dependentRequired": {
    "creditCard": ["expirationDate"]
  },
  "maxProperties": 2
}
```
