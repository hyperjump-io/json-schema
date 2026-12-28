# `false-then-else`

In `recommended`, as a warning.

`then` or `else` that allows nothing when a simpler schema would say the
same thing, or when nothing is valid at all:

- `if` with a `then` that allows nothing and no `else`. A value is only valid
  if it fails `if`, so use `not` with the `if` schema instead.
- `if` with an `else` that allows nothing and no `then`. A value is only valid
  if it passes `if`, so use the `if` schema on its own, like in `allOf`.
- `then` and `else` that both allow nothing. Nothing is valid, whatever `if`
  says, so one of them is probably a mistake.

A branch allows nothing if it's `false` or if its keywords can't all pass for
any value, like `{ "type": "string", "const": 1 }`. A branch that says so with
`not: {}` or a `$ref` isn't reported.

When the other branch allows something, the rewrite isn't as simple, so that
isn't reported either. Without `if`, `then-else-without-if` reports `then` and
`else` instead. It has no options.

## Examples

### Reported

#### `then` that's `false`

This allows any country but `"US"`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" }
  },
  "if": {
    "properties": { "country": { "const": "US" } },
    "required": ["country"]
  },
  "then": false
}
```

> 'if' with a 'then' that allows nothing is the same as 'not' with the 'if' schema

#### `else` that's `false`

This only allows `"US"`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" }
  },
  "if": {
    "properties": { "country": { "const": "US" } },
    "required": ["country"]
  },
  "else": false
}
```

> 'if' with an 'else' that allows nothing is the same as the 'if' schema on its own

#### `then` that allows nothing without being `false`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" }
  },
  "if": {
    "properties": { "country": { "const": "US" } },
    "required": ["country"]
  },
  "then": { "enum": [] }
}
```

> 'if' with a 'then' that allows nothing is the same as 'not' with the 'if' schema

#### `then` and `else` that are both `false`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" }
  },
  "if": {
    "properties": { "country": { "const": "US" } },
    "required": ["country"]
  },
  "then": false,
  "else": false
}
```

> 'then' and 'else' both allow nothing, so nothing is valid

### Not reported

#### `not` instead of `then` that's `false`

This allows the same values as the first example.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "country": { "type": "string" }
  },
  "not": {
    "properties": { "country": { "const": "US" } },
    "required": ["country"]
  }
}
```

#### `false` when the other branch allows something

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
  "then": false,
  "else": { "required": ["province"] }
}
```
