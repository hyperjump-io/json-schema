# `keyword-without-type`

In `recommended`, as a warning.

A keyword that only applies to one type of value, like `properties` to objects or
`minimum` to numbers, when nothing says what type the value is. The keyword
ignores values of other types, so they're valid. For example, a schema with only
`properties` and `required` accepts `"hello"` and `42`.

To fix it, add `type`. If other types should be valid too, list them, like
`["object", "null"]`. A `const` or `enum` works as well, because it says exactly
which values are valid.

Formats are checked the same way. `date` only applies to strings, for example. A
custom format is only checked if its definition has [`types`](../../extending/formats.md).

If the `type` is there but doesn't allow the keyword's type,
[`keyword-for-disallowed-type`](keyword-for-disallowed-type.md) reports it
instead.

## Where the type can be

The `type` doesn't have to be next to the keyword. It can be anywhere that has to
pass for the same value:

- In a schema that this one applies, like the one `$ref` refers to
- Next to the keyword this schema is in, like `anyOf`
- Next to every `$ref` to a definition
- In `if`, for a keyword in `then`

It can't be in another schema of the same `anyOf` or `oneOf`, because a value
doesn't have to match that one. If every schema in the `anyOf` has a `type`,
that's enough for the keywords next to it.

Every keyword that needs a `type` is reported, but one `type` can fix several of
them. If several schemas apply to the same value, the outermost one is usually
the best place for it, because it covers the schemas inside it too.

If only some of the schemas that use a definition have a `type`, the ones that
don't are reported, on the `$ref`. If none of them do, the keywords in the
definition are reported, because that's where one `type` covers every use. A
definition in another document is always reported on the `$ref`.

## When it isn't reported

- In a definition that nothing in the document uses, because the schemas that use
  it might have a `type`
- When a reference can't be followed, because it might lead to a `type`
- When a keyword that applies to the same value is invalid, because it might have
  been what says the type
- In `not`, because values of other types are already rejected there
- In `propertyNames`, because property names are always strings

The rule applies to every dialect. It has no options.

## Examples

### Reported

#### `properties` without `type`

Adding `"type": "object"` fixes both.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
    "name": { "type": "string" }
  },
  "required": ["name"]
}
```

> 'properties' applies only to objects, but there's no 'type', so values of other types are valid
>
> 'required' applies only to objects, but there's no 'type', so values of other types are valid

#### Several schemas for the same value

Adding `"type": "object"` next to `properties` covers the schemas in `anyOf` too.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "anyOf": [
    { "required": ["email"] },
    { "required": ["phone"] }
  ],
  "properties": {
    "email": { "type": "string" },
    "phone": { "type": "string" }
  }
}
```

> 'required' applies only to objects, but there's no 'type', so values of other types are valid
>
> 'required' applies only to objects, but there's no 'type', so values of other types are valid
>
> 'properties' applies only to objects, but there's no 'type', so values of other types are valid

#### A type in another schema of an `anyOf`

This is meant to allow an empty string or a currency code. `const` only says what
the first schema allows, and `pattern` ignores values that aren't strings, so
`42` is valid.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "anyOf": [
    { "const": "" },
    { "pattern": "^[A-Z]{3}$" }
  ]
}
```

> 'pattern' applies only to strings, but there's no 'type', so values of other types are valid

#### A definition that's used with and without a `type`

`firstName` has a `type`, but `lastName` doesn't, so `lastName` is reported.
Adding the `type` to the definition instead would cover both.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "firstName": { "$ref": "#/$defs/name", "type": "string" },
    "lastName": { "$ref": "#/$defs/name" }
  },
  "$defs": {
    "name": { "minLength": 1 }
  }
}
```

> 'minLength' in '$ref' applies only to strings, but there's no 'type', so values of other types are valid

### Not reported

#### `type` next to `anyOf`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "email": { "type": "string" },
    "phone": { "type": "string" }
  },
  "anyOf": [
    { "required": ["email"] },
    { "required": ["phone"] }
  ]
}
```

#### A condition with a `type`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "if": { "type": "object" },
  "then": {
    "properties": {
      "name": { "type": "string" }
    },
    "required": ["name"]
  }
}
```

#### A `type` in every schema of an `anyOf`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "minLength": 1,
  "anyOf": [
    { "type": "string" },
    { "type": "null" }
  ]
}
```
