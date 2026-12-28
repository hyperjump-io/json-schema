# `empty-array`

In `recommended`, as an error.

An empty array where the specs say it can't be empty. Each one still has an
obvious meaning, so this implementation accepts it. Other implementations
might not, so it's an error in the recommended preset.

| Keyword | Drafts | An empty array |
| --- | --- | --- |
| `allOf` | All | Has no effect |
| `anyOf`, `oneOf` | All | Allows nothing |
| `prefixItems` | 2020-12 and later | Has no effect |
| `type` | v1 | Allows nothing |
| `conditional` | v1 | Has no effect |
| `required`, and the arrays in `dependencies` | Draft-04 | Has no effect |
| `enum` | Draft-04 | Allows nothing |

If something is missing, add it. Otherwise, remove the keyword. If the empty
array allows nothing, removing it means every value is allowed, so if you
meant to allow nothing, use `false`, or `not: {}` in draft-04.

Where an empty array is allowed, like `enum` after draft-04,
[`keyword-allows-nothing`](keyword-allows-nothing.md) and
[`no-effect`](no-effect.md) report what it does instead. It has no options.

## Examples

### Reported

#### An empty `anyOf`

Nothing is valid. It was probably meant to require `email` or `phone`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "email": { "type": "string" },
    "phone": { "type": "string" }
  },
  "anyOf": []
}
```

> 'anyOf' can't be empty

#### An empty `required` and `dependencies` in draft-04

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "type": "object",
  "properties": {
    "card": { "type": "string" },
    "billingAddress": { "type": "string" }
  },
  "required": [],
  "dependencies": { "card": [] }
}
```

> 'required' can't be empty
>
> 'dependencies' for 'card' can't be empty

### Not reported

#### An `anyOf` that isn't empty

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

#### An empty `required` after draft-04

`no-effect` reports this one, as a warning.

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  },
  "required": []
}
```
