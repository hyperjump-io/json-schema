# `invalid-default-or-example`

In `recommended`, as a warning.

A `default` value or a value in `examples` that isn't valid against the schema
it's in. Tools use these to fill in missing values and to show people what to
write, so an invalid one causes an error or teaches a mistake. The message names
the keywords that reject the value.

Often, the schema changed and the value didn't. Correct the value, or the schema
if the value is right. These are common too:

- `null` as the default for a value that's optional. Remove `default`, or add
  `"null"` to `type` if `null` is allowed.
- `{}` as the default for an object with `required` properties. Add those
  properties to the default, or remove it.

A value that `format` rejects is only reported in dialects where `format` is
validated. By default, it is in draft-07 but not in 2020-12. If the result
depends on a reference that can't be followed, the value isn't reported.

## Defaults from another schema

A schema without a `default` gets one from the schemas it applies, like the
definition its `$ref` refers to. That default can be valid for the definition,
but not for the schema that uses it. Say `name` has the default `"unknown"`, and
`nickname` refers to `name` but adds `maxLength: 5`. Then `nickname` has a
default that's too long for it.

The rule reports that on `nickname`, not on `name`, because the default is fine
for `name`, and might be fine for other properties that use it. To fix it, give
`nickname` a default of its own.

`examples` work the same way. So do schemas in `allOf`, `anyOf`, and `oneOf`, and
definitions in other documents. A `default` in `not` or `if` is only checked
against its own schema.

## Dialects and options

The rule applies to every dialect, but draft-04 doesn't have `examples`. It has
no options.

## Examples

### Reported

#### An invalid default

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "port": { "type": "integer", "default": "8080" }
  }
}
```

> 'type' rejects the 'default' value

#### Invalid examples

Each invalid example is reported.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "string",
  "pattern": "^[A-Z]{3}$",
  "examples": ["USD", "eur", "¥"]
}
```

> 'pattern' rejects this example
>
> 'pattern' rejects this example

#### A default that a `$ref` rejects

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "timeout": { "$ref": "#/$defs/seconds", "default": 0 }
  },
  "$defs": {
    "seconds": { "type": "integer", "minimum": 1 }
  }
}
```

> '$ref' rejects the 'default' value

#### A definition's default that isn't valid where it's used

`"unknown"` is fine for `fullName`, but it's too long for `nickname`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "fullName": { "$ref": "#/$defs/name" },
    "nickname": { "$ref": "#/$defs/name", "maxLength": 5 }
  },
  "$defs": {
    "name": { "type": "string", "default": "unknown" }
  }
}
```

> 'maxLength' rejects the 'default' value from '$ref'

### Not reported

#### A property with a default of its own

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "fullName": { "$ref": "#/$defs/name" },
    "nickname": { "$ref": "#/$defs/name", "maxLength": 5, "default": "?" }
  },
  "$defs": {
    "name": { "type": "string", "default": "unknown" }
  }
}
```

#### `null` where `type` allows it

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": ["string", "null"],
  "default": null
}
```
