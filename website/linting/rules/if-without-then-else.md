# `if-without-then-else`

In `recommended`, as a warning.

`if` without a `then` or `else` in the same schema. `if` never makes a value
invalid on its own, so the condition doesn't decide anything. Add the
missing `then` or `else`. If the schema should always apply, use `allOf`
instead.

When `if` passes, its annotations are still collected. In 2019-09 and later,
that means it can mark properties or items as evaluated for
`unevaluatedProperties` and `unevaluatedItems`. That's rarely intended, but
if you're relying on it, turn the rule off for that schema with a
[configuration comment](../configuration-comments.md).

The rule applies to draft-07 and later, which have `if`, and to custom
dialects that have it, even under another name. It has no options.

## Examples

### Reported

#### `if` without `then` or `else`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" },
    "state": { "type": "string" }
  },
  "if": {
    "properties": { "country": { "const": "US" } },
    "required": ["country"]
  }
}
```

> 'if' without 'then' or 'else' only collects annotations

#### `if` that `unevaluatedProperties` depends on

Here, `state` is only allowed when `country` is `"US"`, because that's when
`if` marks it as evaluated.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" }
  },
  "if": {
    "properties": {
      "country": { "const": "US" },
      "state": { "type": "string" }
    },
    "required": ["country"]
  },
  "unevaluatedProperties": false
}
```

> 'if' without 'then' or 'else' only collects annotations

### Not reported

#### `if` with `then`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" },
    "state": { "type": "string" }
  },
  "if": {
    "properties": { "country": { "const": "US" } },
    "required": ["country"]
  },
  "then": { "required": ["state"] }
}
```

#### `if` with `else`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" },
    "province": { "type": "string" }
  },
  "if": {
    "properties": { "country": { "const": "US" } },
    "required": ["country"]
  },
  "else": { "required": ["province"] }
}
```
