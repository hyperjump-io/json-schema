# `empty-then-else`

In `recommended`, as a warning.

`then` or `else` that every value is valid against and that does nothing
else: it has no annotations and doesn't mark anything as evaluated.
Examples are `true`, `{}`, a schema with nothing but `$comment`, or a
schema whose keywords do nothing, like `properties: {}`. A reference to
such a schema counts too. The branch never fails and adds nothing, so
it's probably unfinished. Finish the branch, or remove it if there's nothing
to check. A schema with annotations, like `description`, isn't reported,
because the annotations only apply when that branch does.

The rule also covers the other keywords that apply a schema on a condition:
`dependentSchemas`, `dependencies` in draft-04 through draft-07, and v1's
`conditional`. For those, the message is on the empty schema and doesn't
name a keyword.

Without `if`, `then` and `else` aren't branches, so `then-else-without-if`
reports them instead. It has no options.

## Examples

### Reported

#### An empty `then`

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
  "then": {}
}
```

> 'then' has no effect, because every value is valid against it

#### `true`, or only a `$comment`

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
  "then": true,
  "else": { "$comment": "TODO: other countries" }
}
```

> 'then' has no effect, because every value is valid against it
>
> 'else' has no effect, because every value is valid against it

#### A reference to an empty schema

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
  "then": { "$ref": "#/$defs/usAddress" },
  "$defs": { "usAddress": {} }
}
```

> 'then' has no effect, because every value is valid against it

#### An empty schema in `dependentSchemas`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "card": { "type": "string" },
    "billingAddress": { "type": "string" },
    "coupon": { "type": "string" }
  },
  "dependentSchemas": {
    "card": { "required": ["billingAddress"] },
    "coupon": {}
  }
}
```

> This schema has no effect, because every value is valid against it

### Not reported

#### A `then` that checks something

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

#### A `then` with only annotations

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
  "then": { "description": "An address in the United States" }
}
```
