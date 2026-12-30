# `single-value-range`

In `recommended`, as a warning.

A `minimum` and `maximum` with the same value, when the `type` only allows
numbers. Only that number is valid, and `const` says so more clearly. To fix it,
replace both limits with a `const`. If the `type` is in the same schema, you don't
need that anymore either, which
[`type-implied-by-value`](type-implied-by-value.md) reports.

If the `type` allows other types too, it isn't reported, because `const` wouldn't
allow values of those types. Without a `type`,
[`keyword-without-type`](keyword-without-type.md) reports the limits.

It also isn't reported if nothing is valid, because one of the limits is exclusive
or another keyword rejects the number. For most of those,
[`contradictory-limits`](contradictory-limits.md) says what's wrong.

The limits have to be in the same schema. The `type` can also be in one that has
to pass wherever they apply, like the one `$ref` refers to.

The rule applies to every dialect. Draft-04 doesn't have `const`, so there it
suggests an `enum` with one value. It has no options.

## Examples

### Reported

#### Equal limits

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "version": { "type": "integer", "minimum": 2, "maximum": 2 }
  }
}
```

> 'minimum' and 'maximum' are both 2, so they can be 'const': 2 instead

#### Equal limits in draft-04

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "type": "object",
  "properties": {
    "version": { "type": "integer", "minimum": 2, "maximum": 2 }
  }
}
```

> 'minimum' and 'maximum' are both 2, so they can be 'enum': [2] instead

### Not reported

#### Limits that allow more than one number

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "rating": { "type": "integer", "minimum": 1, "maximum": 5 }
  }
}
```

#### A `type` that allows other types

`null` is valid here, but `const` wouldn't allow it.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "version": { "type": ["integer", "null"], "minimum": 2, "maximum": 2 }
  }
}
```
