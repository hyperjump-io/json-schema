# `single-value-enum`

In `recommended`, as a warning.

An `enum` with only one value, like `"enum": ["circle"]`. It allows the same
value as `"const": "circle"`, but `const` makes it clear that there's only one.
To fix it, use `const` and take the value out of the array.

An `enum` next to a `const` isn't reported here, because the schema already has a
`const`. If the `enum` allows the `const` value,
[`keyword-implied-by-value`](keyword-implied-by-value.md) reports it. If it
doesn't, [`impossible-value`](impossible-value.md) does.

The rule applies to draft-06 and later, because draft-04 doesn't have `const`. It
has no options.

## Examples

### Reported

#### An `enum` with one value

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "kind": { "enum": ["circle"] },
    "radius": { "type": "number" }
  }
}
```

> 'enum' has only one value, so it can be 'const' instead

### Not reported

#### More than one value

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "kind": { "enum": ["circle", "square"] }
  }
}
```

#### One value in draft-04

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "type": "object",
  "properties": {
    "kind": { "enum": ["circle"] },
    "radius": { "type": "number" }
  }
}
```
