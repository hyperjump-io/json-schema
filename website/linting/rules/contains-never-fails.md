# `contains-never-fails`

In `recommended`, as a warning.

A `contains` with `"minContains": 0` and no `maxContains`. Any number of items can
match, even none, so the `contains` never fails.

To fix it, decide how many items should match:

- **At least one:** remove `minContains`, because 1 is the default.
- **Up to a limit:** add `maxContains`.
- **Any number:** remove both keywords.

In 2020-12 and later, `unevaluatedItems` doesn't apply to the items that `contains`
matches. A `contains` that never fails is useful for that, so it isn't reported if
there's an `unevaluatedItems` that applies to the same array. In 2019-09,
`unevaluatedItems` applies to those items too, so it's still reported.

Without `contains`, `minContains` has no effect at all, which
[`missing-sibling`](missing-sibling.md) reports.

The rule applies to 2019-09 and later, which have `minContains`. It has no options.

## Examples

### Reported

#### `minContains` without `maxContains`

This is a team's roles. It looks like it requires an administrator, but a team
without one is valid.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "roles": {
      "type": "array",
      "items": { "type": "string" },
      "contains": { "const": "admin" },
      "minContains": 0
    }
  }
}
```

> 'minContains' is 0 and there's no 'maxContains', so 'contains' never fails

### Not reported

#### `minContains` with `maxContains`

A team doesn't need an administrator, but it can't have more than two.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "roles": {
      "type": "array",
      "items": { "type": "string" },
      "contains": { "const": "admin" },
      "minContains": 0,
      "maxContains": 2
    }
  }
}
```

#### `contains` with `unevaluatedItems`

The first item is a name, and any others have to be numbers.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "array",
  "prefixItems": [{ "type": "string" }],
  "contains": { "type": "number" },
  "minContains": 0,
  "unevaluatedItems": false
}
```

#### `minContains` greater than 0

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "array",
  "items": { "type": "string" },
  "contains": { "const": "admin" },
  "minContains": 2
}
```
