# `unsafe-integer-limit`

In `recommended`, as a warning.

A limit beyond ±9007199254740991 (2⁵³ - 1), when the `type` only allows integers.
Many implementations use double-precision numbers, including JavaScript ones like
this one. Past that point, doubles can't represent every integer, so different
integers become the same number. For example, a `maximum` of 9007199254740992 also
accepts 9007199254740993, because JavaScript reads both as 9007199254740992.

If you don't need numbers that big, use a limit inside the range. If you do,
consider making the value a string, so that every implementation keeps all its
digits.

Sometimes a limit like this is on purpose, like the highest 64-bit integer. If
everything that reads your data uses 64-bit integers, turn this rule off.

An exclusive limit of ±9007199254740992 isn't reported, because it's always
compared correctly. Integers past it never round to one that it allows.

The `type` can be in the same schema, or in one that has to pass wherever the
limit applies, like the one `$ref` refers to. The rule applies to every dialect.
It has no options.

## Examples

### Reported

#### The highest 64-bit integer

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "id": {
      "type": "integer",
      "minimum": 1,
      "maximum": 9223372036854775807
    }
  }
}
```

> 'maximum' is beyond ±9007199254740991, so implementations that use doubles might compare it inexactly

### Not reported

#### The highest safe integer

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "id": {
      "type": "integer",
      "minimum": 1,
      "maximum": 9007199254740991
    }
  }
}
```

#### An exclusive limit after the highest safe integer

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "id": {
      "type": "integer",
      "minimum": 1,
      "exclusiveMaximum": 9007199254740992
    }
  }
}
```

#### A `type` that allows other numbers

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "distance": { "type": "number", "minimum": 0, "maximum": 1e20 }
  }
}
```
