# `duplicate-enum-values`

In `recommended`, as a warning.

A value in `enum` that's equal to one before it. Listing a value twice doesn't
change what's valid. If you meant to list a different value, the schema rejects
that value until you correct the duplicate. Otherwise, remove the duplicate.
Each one is reported.

Values are compared the way JSON Schema compares them, so `1` and `1.0` are
equal, and so are objects with the same properties in a different order. Strings
are case-sensitive.

The rule applies to draft-06 and later, which say the values should be unique.
Draft-04 says they must be, so there,
[`duplicate-array-items`](duplicate-array-items.md) reports them as an error. It
has no options.

## Examples

### Reported

#### A duplicate string

The second `"shipped"` was probably meant to be `"delivered"`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "enum": ["pending", "shipped", "shipped"]
}
```

> 'shipped' is already in 'enum'

#### Objects with properties in a different order

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "enum": [
    { "width": 800, "height": 600 },
    { "height": 600, "width": 800 }
  ]
}
```

> This value is already in 'enum'

### Not reported

#### Values that aren't equal

A number isn't equal to a string, and strings that differ only by case aren't
equal.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "enum": [1, "1", "one", "One"]
}
```

#### `enum` in draft-04

[`duplicate-array-items`](duplicate-array-items.md) reports this one, as an
error.

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "enum": ["pending", "shipped", "shipped"]
}
```
