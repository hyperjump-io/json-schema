# `implicit-dialect`

In `recommended`, as a warning.

A schema that doesn't say which dialect it's in, so it only works where something else
does. Another tool might not know the dialect, or assume a different one, and then the
schema could be an error or allow different values.

There are two ways that can happen:

- **The schema has no `$schema`.** Its dialect comes from how it was loaded: the
  [`defaultDialects`](../../guides/dialects.md#schemas-without-schema) option of the
  config, a `dialectUri` option, or the `schema` parameter of an HTTP response's
  `Content-Type`. Add `$schema` with the URI in the message. The specification recommends
  that every schema has one.
- **The `$schema` is next to a `$ref`.** In draft-04 through draft-07, everything next to
  a `$ref` is ignored. This implementation uses a `$schema` there, but another one might
  not. Move the `$ref` into an `allOf`, so the `$schema` isn't next to it anymore.

These aren't reported:

- **A schema whose dialect isn't known:** that's an error, whether this rule is on or
  not.
- **An embedded schema:** it has the dialect of the schema it's in.
- **A boolean schema:** it can't have a `$schema`.
- **`$schema` next to a `$ref` that isn't at the root:**
  [`misplaced-dialect`](misplaced-dialect.md) reports it.

The rule applies to every dialect. It has no options.

## Examples

### Reported

#### A dialect from `defaultDialects`

With `defaultDialects` giving its URL `https://json-schema.org/draft/2020-12/schema`:

```json dialect=https://json-schema.org/draft/2020-12/schema
{
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  }
}
```

> The schema doesn't have '$schema', so it's 'https://json-schema.org/draft/2020-12/schema' only because of how it was loaded

#### `$schema` next to a `$ref` in draft-07

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "$ref": "https://example.com/person"
}
```

> '$schema' might be ignored, because it's next to '$ref'

### Not reported

#### With `$schema`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  }
}
```

#### A `$ref` in `allOf` in draft-07

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "allOf": [{ "$ref": "https://example.com/person" }]
}
```

#### An embedded schema without `$schema`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "address": { "$ref": "https://example.com/address" }
  },
  "$defs": {
    "address": {
      "$id": "https://example.com/address",
      "type": "string"
    }
  }
}
```
