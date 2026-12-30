# `property-names-type`

In `recommended`, as a warning.

A `propertyNames` schema that's written as if property names could be something
other than strings. They're always strings, even one that looks like a number, like
`"1"`.

The rule reports:

- **A `type` that allows strings:** it has no effect, so remove it.
- **A `type` that doesn't allow strings:** it rejects every property name, so only
  objects without properties are valid. If the schema is meant for the properties'
  values, move it to `additionalProperties`. If you only want empty objects, use
  `"maxProperties": 0`.
- **A keyword that doesn't apply to strings, like `minimum`:** it has no effect. To
  limit names that look like numbers, use a `pattern`.
- **A `const` or `enum` value that isn't a string:** no property name can match it.
  If you mean a name that looks like a number, put it in quotes.

The rule also checks the schemas written in keywords like `allOf` and `anyOf`. If a
`$ref` refers to a schema with a `type` that doesn't allow strings, it's reported on
the `$ref`. Nothing else in that schema is reported, because it might be used for
other values too.

The rule applies to draft-06 and later, because draft-04 doesn't have
`propertyNames`. It has no options.

## Examples

### Reported

#### `"type": "string"`

These are translations by language code.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "propertyNames": {
    "type": "string",
    "pattern": "^[a-z]{2}$"
  },
  "additionalProperties": { "type": "string" }
}
```

> 'type' has no effect in 'propertyNames', because property names are always strings

#### A `type` that doesn't allow strings

This is meant for the values. As it is, only `{}` is valid.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "propertyNames": { "type": "integer" }
}
```

> 'type' doesn't allow strings, so no property name is valid, and only objects without properties are

#### A keyword for numbers

This is meant for products by ID, but an ID like `"0"` is a string when it's a
property name.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "propertyNames": { "minimum": 1 },
  "additionalProperties": { "type": "string" }
}
```

> 'minimum' has no effect in 'propertyNames', because it applies only to numbers, and property names are always strings

#### An `enum` value that isn't a string

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "propertyNames": { "enum": ["default", 404] },
  "additionalProperties": { "type": "string" }
}
```

> This value is a number, but property names are always strings, so it never matches

#### A `$ref` to a schema for numbers

The `productId` definition is right for a value, but not for a property name.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "propertyNames": { "$ref": "#/$defs/productId" },
  "additionalProperties": { "type": "string" },
  "$defs": {
    "productId": { "type": "integer", "minimum": 1 }
  }
}
```

> 'type' in '$ref' doesn't allow strings, so no property name is valid, and only objects without properties are

### Not reported

#### A `pattern` for names that look like numbers

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "propertyNames": { "pattern": "^[1-9][0-9]*$" },
  "additionalProperties": { "type": "string" }
}
```

#### A `$ref` to a schema for strings

The definition needs its `type`, because `defaultLanguage` uses it too.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "defaultLanguage": { "$ref": "#/$defs/language" },
    "translations": {
      "type": "object",
      "propertyNames": { "$ref": "#/$defs/language" },
      "additionalProperties": { "type": "string" }
    }
  },
  "$defs": {
    "language": { "type": "string", "pattern": "^[a-z]{2}$" }
  }
}
```
