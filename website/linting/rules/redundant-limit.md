# `redundant-limit`

In `recommended`, as a warning.

A limit that has no effect, because another one is tighter. For example, a
`"maximum": 6` does nothing next to an `"exclusiveMaximum": 5`. If the two limits
are the same number, the exclusive one is tighter.

To fix it, remove the limit that has no effect. If that's the one you want, remove
the other one instead.

The rule also compares limits with the ones in schemas that have to pass with
them, like the schemas in `allOf` and the one `$ref` refers to. That finds an
attempt to loosen a limit. Schemas can't do that, because a value has to be valid
against all of them. Instead, change the limit in the shared schema, or take it out
of the shared schema and put it where you need it.

Only the limit next to the `$ref` or `allOf` is reported. If that one is the
tighter of the two, nothing is, because narrowing a shared schema is fine.

These aren't reported here:

- A lower limit that's greater than an upper limit, which
  [`contradictory-limits`](contradictory-limits.md) reports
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

### Not reported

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
