# `type-implied-by-value`

In `recommended`, as a warning.

A `type` next to a `const` or `enum`, when it allows the `const` value or every
value in the `enum`. The `const` or `enum` already says exactly which values are
valid, so the `type` doesn't change anything. To fix it, remove the `type`.

Some tools, like code generators, read the `type` rather than the values. If you
use one, turn this rule off.

If the `type` doesn't allow one of the values,
[`impossible-value`](impossible-value.md) reports the value instead. For
keywords other than `type`, see
[`keyword-implied-by-value`](keyword-implied-by-value.md).

The rule only compares keywords in the same schema, not in schemas that are
combined with `allOf` or `$ref`. It applies to every dialect, but draft-04 doesn't
have `const`. It has no options.

## Examples

### Reported

#### `type` with `enum`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "status": {
      "type": "string",
      "enum": ["pending", "shipped", "delivered"]
    }
  }
}
```

> 'type' has no effect, because it allows every value in 'enum'

#### `type` with `const`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "version": { "type": "integer", "const": 2 }
  }
}
```

> 'type' has no effect, because it allows the 'const' value

### Not reported

#### `enum` without `type`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "status": { "enum": ["pending", "shipped", "delivered"] }
  }
}
```

#### `type` without `const` or `enum`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "trackingNumber": { "type": "string" }
  }
}
```
