# `redundant-schema`

In `recommended`, as a warning.

A schema in `allOf` or `anyOf` that has no effect because of another schema in the
same list. The keyword means the same thing without it.

- **In `anyOf`:** it allows nothing the other one doesn't, so any value it allows
  already passes.
- **In `allOf`:** it allows everything the other one does, so any value it rejects
  already fails.
- **In both:** it's a copy.

Remove it, or change it if it was meant to be different. For example, a limit might
have the wrong value, or a copy might be missing the change it was made for.

A redundant schema in `anyOf` can be there on purpose, like known values next to
`"type": "string"`. If so, give it a `title` or a `description` that says what it's
for. That's an effect, so it isn't reported anymore.

Schemas are compared by what they mean, as far as that's known without trying values:

- Types, including `integer` as a kind of `number`
- Limits, like `maximum` and `minLength`
- `const` and `enum` values
- Required properties
- The schemas for properties and items, compared the same way
- References to schemas in the same document

Anything else, like `pattern`, is only known to allow what the same keyword with the
same value allows. So the rule doesn't find every redundant schema, but the ones it
reports are redundant.

A copy doesn't have to be written the same way. For example, `"const": 1` is the same
as `"enum": [1]`, and the order of the keywords doesn't matter. Annotations do matter,
so two schemas with different titles aren't copies.

If two schemas allow the same values, the later one is reported. If a reference needs
that one, the earlier one is reported instead.

These aren't reported:

- **A schema that a reference needs:** it has an `$id`, an `$anchor`, or a
  `$dynamicAnchor`, or a `$ref` refers to it or to something in it. The reference
  would break without it.
- **A schema that annotates, unless it's a copy:** the annotation is an effect.
- **A schema that `unevaluatedProperties` or `unevaluatedItems` might depend on, unless
  it's a copy:** this is one that evaluates properties or items. In the root schema or
  in `$defs`, another document might use the schema with one of those keywords.

The rule applies to every dialect. For schemas in `oneOf`, see
[`covered-one-of`](covered-one-of.md). It has no options.

## Examples

### Reported

#### Known values next to their type

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "size": {
      "anyOf": [
        { "enum": ["small", "large"] },
        { "type": "string" }
      ]
    }
  }
}
```

> This schema has no effect, because 'anyOf/1' allows everything it allows

#### A looser limit in `allOf`

A `username` can't have more than 20 characters, so the limit of 50 never matters.

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "username": {
      "allOf": [
        { "$ref": "#/definitions/shortText" },
        { "$ref": "#/definitions/text" }
      ]
    }
  },
  "definitions": {
    "shortText": { "type": "string", "maxLength": 20 },
    "text": { "type": "string", "maxLength": 50 }
  }
}
```

> This schema has no effect, because it allows everything 'allOf/0' allows

#### An extra required property

An object with `email` and `phone` already passes because it has `email`.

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
    { "required": ["email", "phone"] }
  ]
}
```

> This schema has no effect, because 'anyOf/0' allows everything it allows

#### A copy

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "id": {
      "anyOf": [
        { "type": "string" },
        { "type": "integer" },
        { "type": "string" }
      ]
    }
  }
}
```

> This schema is already in 'anyOf', so it has no effect

### Not reported

#### Known values with a description

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "size": {
      "anyOf": [
        {
          "description": "The sizes that are always in stock",
          "enum": ["small", "large"]
        },
        { "type": "string" }
      ]
    }
  }
}
```

#### Schemas that each allow something the other doesn't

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

#### A schema that a `$ref` refers to

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": {
      "anyOf": [
        { "type": "string" },
        { "$anchor": "code", "type": "string", "maxLength": 3 }
      ]
    },
    "country": { "$ref": "#code" }
  }
}
```
