# `keyword-implied-by-value`

In `recommended`, as a warning.

A keyword next to `const` or `enum` that allows the `const` value or every value
in `enum`. Only those values can be valid, so the keyword has no effect. For
example, `minLength: 3` does nothing next to `enum: ["one", "two"]`.

Remove the keyword, because the values already say everything. If you meant to
allow more values than the ones listed, remove `const` or `enum` instead.

Keywords that apply schemas are checked too, like `allOf`, `properties`, and
`$ref`. A `$ref` is reported even if you want it there to show which list a value
is from, like `const: "shipped"` next to a `$ref` to a list of statuses. In that
case, turn the rule off for that schema with a
[configuration comment](../configuration-comments.md).

These aren't reported:

- A keyword that adds an annotation, like `format`, or an `anyOf` that gives each
  value a `title`
- A keyword that evaluates properties or items, if an `unevaluatedProperties` or
  `unevaluatedItems` might depend on it
- `type`, which [`type-implied-by-value`](type-implied-by-value.md) reports, so
  you can turn that off on its own
- A keyword that rejects one of the values, because
  [`impossible-value`](impossible-value.md) reports the value

The rule only looks for `const` and `enum` in the same schema. If a schema has
both, `enum` is checked like any other keyword next to `const`.

The rule applies to every dialect, but draft-04 doesn't have `const`. It has no
options.

## Examples

### Reported

#### A keyword that allows every value in `enum`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "enum": ["pending", "shipped", "delivered"],
  "minLength": 1
}
```

> 'minLength' has no effect, because it allows every value in 'enum'

#### A keyword for another type

`minimum` only applies to numbers, so it allows every string.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "enum": ["low", "high"],
  "minimum": 0
}
```

> 'minimum' has no effect, because it allows every value in 'enum'

#### A `$ref` next to `const`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "status": {
      "$ref": "#/$defs/status",
      "const": "shipped"
    }
  },
  "$defs": {
    "status": { "enum": ["pending", "shipped", "delivered"] }
  }
}
```

> '$ref' has no effect, because it allows the 'const' value

### Not reported

#### A `$ref` with a configuration comment

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "status": {
      "$comment": "json-schema-lint-disable keyword-implied-by-value",
      "$ref": "#/$defs/status",
      "const": "shipped"
    }
  },
  "$defs": {
    "status": { "enum": ["pending", "shipped", "delivered"] }
  }
}
```

#### An `anyOf` that describes each value

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "enum": ["low", "high"],
  "anyOf": [
    { "const": "low", "title": "Whenever you have time" },
    { "const": "high", "title": "Today" }
  ]
}
```
