# `redundant-limit`

In `recommended`, as a warning.

A limit that has no effect, because another keyword already allows less. For
example, a `"maximum": 6` does nothing next to an `"exclusiveMaximum": 5`.

To fix it, remove the limit that has no effect. If that's the one you want, change
the other keyword instead.

## What's checked

| Limit | Has no effect if |
| --- | --- |
| `minimum`, `maximum`, `exclusiveMinimum`, or `exclusiveMaximum` | Another limit is tighter. If they're the same number, the exclusive one is. |
| `minItems` | `contains` or `minContains` already requires that many items |
| `maxItems` | `items: false` already allows no more than that |
| `minProperties` | That many properties are already required |
| `maxProperties` | `additionalProperties: false` already allows no more than that |

Check what a `minProperties` was meant to count. It counts the required properties
too, so `"minProperties": 1` doesn't mean one more than those.

The rule also compares limits with the ones in schemas that have to pass with
them, like the schemas in `allOf` and the one `$ref` refers to, including lengths
like `maxLength`. That finds an attempt to loosen a limit. Schemas can't do that, because a value has to be valid
against all of them. Instead, change the limit in the shared schema, or take it out
of the shared schema and put it where you need it.

Only the limit next to the `$ref` or `allOf` is reported. If that one is the
tighter of the two, nothing is, because narrowing a shared schema is fine.

These aren't reported here:

- Limits that nothing can meet, like a `minimum` that's greater than the
  `maximum`, which [`contradictory-limits`](contradictory-limits.md) reports
- Limits in schemas that don't always have to pass, like the ones in `anyOf`

The rule applies to every dialect. In draft-04, `exclusiveMinimum` and
`exclusiveMaximum` are booleans that change the limit next to them, so they aren't
limits of their own. It has no options.

## Examples

### Reported

#### A `maximum` greater than `exclusiveMaximum`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "temperature": {
      "type": "number",
      "maximum": 40,
      "exclusiveMaximum": 38
    }
  }
}
```

> 'maximum' has no effect, because 'exclusiveMaximum' is lower

#### Equal limits

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "price": {
      "type": "number",
      "minimum": 0,
      "exclusiveMinimum": 0
    }
  }
}
```

> 'minimum' has no effect, because 'exclusiveMinimum' excludes the same value

#### Loosening a limit from a `$ref`

This is meant to allow up to 150%, but the highest `markup` is still 100.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "markup": { "$ref": "#/$defs/percent", "maximum": 150 }
  },
  "$defs": {
    "percent": { "type": "number", "minimum": 0, "maximum": 100 }
  }
}
```

> 'maximum' has no effect, because 'maximum' in '$ref' is lower

#### Loosening a length

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "title": { "$ref": "#/$defs/shortText" },
    "summary": { "$ref": "#/$defs/shortText", "maxLength": 200 }
  },
  "$defs": {
    "shortText": { "type": "string", "maxLength": 50 }
  }
}
```

> 'maxLength' has no effect, because 'maxLength' in '$ref' is lower

#### `minProperties` with `required`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "email": { "type": "string" },
    "phone": { "type": "string" }
  },
  "required": ["name"],
  "minProperties": 1
}
```

> 'minProperties' has no effect, because 'required' already requires 1 property

#### `minItems` with `contains`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "array",
  "contains": { "const": "admin" },
  "minItems": 1
}
```

> 'minItems' has no effect, because 'contains' already requires 1 item

#### `maxItems` with `items: false`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "array",
  "prefixItems": [
    { "type": "number", "title": "Latitude" },
    { "type": "number", "title": "Longitude" }
  ],
  "items": false,
  "maxItems": 2
}
```

> 'maxItems' has no effect, because 'items' already allows at most 2 items

### Not reported

#### `minProperties` greater than the number of required properties

This requires an `email` or a `phone`, or both.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "email": { "type": "string" },
    "phone": { "type": "string" }
  },
  "required": ["name"],
  "additionalProperties": false,
  "minProperties": 2
}
```

#### Narrowing a limit from a `$ref`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "discount": { "$ref": "#/$defs/percent", "maximum": 50 }
  },
  "$defs": {
    "percent": { "type": "number", "minimum": 0, "maximum": 100 }
  }
}
```

#### Draft-04's `exclusiveMinimum`

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "type": "object",
  "properties": {
    "price": {
      "type": "number",
      "minimum": 0,
      "exclusiveMinimum": true
    }
  }
}
```
