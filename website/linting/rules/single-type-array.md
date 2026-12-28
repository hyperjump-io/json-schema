# `single-type-array`

In `recommended`, as a warning.

A `type` that's an array with only one type, like `["string"]`. It means the same
as `"string"`, which is simpler to read. To fix it, remove the brackets.

Some people always write an array, so that adding a type later is a smaller
change. If you do that, turn this rule off.

An array with the same type twice, like `["string", "string"]`, isn't reported
here. [`duplicate-array-items`](duplicate-array-items.md) reports it instead.

The rule applies to every dialect. It has no options.

## Examples

### Reported

#### An array with one type

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": ["string"] }
  }
}
```

> 'type' has only one type, so it can be "string" instead of an array

### Not reported

#### A type without an array

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  }
}
```

#### More than one type

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "nickname": { "type": ["string", "null"] }
  }
}
```
