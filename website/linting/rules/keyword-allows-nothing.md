# `keyword-allows-nothing`

In `recommended`, as a warning.

A keyword that nothing is valid against, so the schema it's in fails every
instance. That's what `false` is for, so this is more likely a mistake or
something missing. Examples are:

- An empty `enum` or `type`, in drafts that allow one
- `allOf` with a schema that allows nothing, like `false` or
  `{ "type": "string", "const": 1 }`
- `anyOf` where every schema allows nothing
- `$ref` to a schema that allows nothing
- `not: {}`, in dialects that have boolean schemas

Fill in what's missing, or fix the part that can't pass. If you meant to allow
nothing, use `false`. Draft-04 doesn't have boolean schemas, so use `not: {}`
there.

The rule works from what keywords mean, so it covers custom keywords too.
These aren't reported:

- `not: {}` in draft-04, or in a schema that `false` can't replace, because it
  has something like a `description` or an `$id`.
- A keyword that only rejects some properties or items, like `items: false` or
  `additionalProperties: false`.
- Keywords that each allow something but contradict each other, whether they're
  next to each other, in `allOf`, or behind a `$ref`. Other rules report those
  and can say why:
  [`contradictory-types`](contradictory-types.md),
  [`contradictory-limits`](contradictory-limits.md),
  [`contradictory-not`](contradictory-not.md),
  [`const-or-enum-value-rejected`](const-or-enum-value-rejected.md), and
  [`required-property-not-allowed`](required-property-not-allowed.md).

Where a spec says an array can't be empty, like `anyOf`, or `enum` in
draft-04, [`empty-array`](empty-array.md) reports it as an error instead. It
has no options.

## Examples

### Reported

#### An empty `enum`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "status": { "enum": [] }
  }
}
```

> 'enum' is empty, so nothing is valid against it

#### An empty `type`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "quantity": { "type": [] }
  }
}
```

> 'type' is empty, so nothing is valid against it

#### `anyOf` with only `false`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "email": { "type": "string" },
    "phone": { "type": "string" }
  },
  "anyOf": [false]
}
```

> 'anyOf' allows nothing, so nothing is valid against it

#### `not: {}`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "legacyId": { "not": {} }
  }
}
```

> 'not' allows nothing. Use 'false' as the schema instead.

#### A reference to a schema that allows nothing

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "legacyId": { "$ref": "#/$defs/removed" }
  },
  "$defs": { "removed": false }
}
```

> '$ref' allows nothing, so nothing is valid against it

### Not reported

#### `false`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "legacyId": false
  }
}
```

#### `not: {}` with a `description`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "legacyId": {
      "description": "Removed in version 2. Use id instead.",
      "not": {}
    }
  }
}
```

#### `not: {}` in draft-04

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "type": "object",
  "properties": {
    "legacyId": { "not": {} }
  }
}
```

#### An `enum` with values

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "status": { "enum": ["pending", "shipped", "delivered"] }
  }
}
```

#### An empty `enum` in draft-04

`empty-array` reports this one, as an error.

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "type": "object",
  "properties": {
    "status": { "enum": [] }
  }
}
```
