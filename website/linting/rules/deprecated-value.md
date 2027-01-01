# `deprecated-value`

In `recommended`, as a warning.

A value in an instance that its schema says is deprecated, with `deprecated: true`. The
instance is valid, but the schema's author wants you to stop using the value, and might
remove it from the schema.

To fix it, use whatever replaced it. The schema's `description` often says what that is.
The message says whether the property is deprecated, or only the value it has:

- **The property is deprecated:** its schema says so whatever the value is. The warning
  is at the property's name.
- **Only the value is deprecated:** the schema that says so only applies to some values,
  like one in an `anyOf`, so you can use a different value. The warning is at the value.

If more than one schema applies to a value, it only takes one with `deprecated: true` to
make it deprecated.

These aren't reported:

- **A value that doesn't match the deprecated schema:** for example, if one of the schemas
  in an `anyOf` is deprecated, only values that match that one are reported.
- **What's inside a deprecated value:** the properties of a deprecated object are only
  reported if their own schemas say they're deprecated.
- **Anything in an invalid instance:** fix its validation errors first.

The rule applies to 2019-09 and later. Draft-04 through draft-07 don't have `deprecated`.
It has no options.

## Examples

### Reported

#### A deprecated property

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "nickname": {
      "description": "Use 'name' instead",
      "type": "string",
      "deprecated": true
    }
  }
}
```

```json instance
{ "name": "Jason", "nickname": "Jay" }
```

> 'nickname' is deprecated

#### One deprecated value of a property

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "status": {
      "anyOf": [
        { "enum": ["active", "closed"] },
        {
          "description": "Use 'closed' instead",
          "const": "archived",
          "deprecated": true
        }
      ]
    }
  }
}
```

```json instance
{ "status": "archived" }
```

> The value of 'status' is deprecated

#### A deprecated item

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "array",
  "items": {
    "anyOf": [
      { "enum": ["read", "write"] },
      { "const": "admin", "deprecated": true }
    ]
  }
}
```

```json instance
["read", "admin"]
```

> This value is deprecated

### Not reported

#### A value that isn't deprecated

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "status": {
      "anyOf": [
        { "enum": ["active", "closed"] },
        { "const": "archived", "deprecated": true }
      ]
    }
  }
}
```

```json instance
{ "status": "active" }
```

#### A deprecated property that isn't used

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "nickname": { "type": "string", "deprecated": true }
  }
}
```

```json instance
{ "name": "Jason" }
```
