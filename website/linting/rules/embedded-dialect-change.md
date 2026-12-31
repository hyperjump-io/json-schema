# `embedded-dialect-change`

In `recommended`, as a warning.

A schema embedded in a 2019-09 schema that has a `$schema` for a different dialect. It
works in this implementation, but 2019-09 says the dialects should be the same, and
leaves what happens when they aren't up to each implementation. Another one might read
the embedded schema in the wrong dialect, or not support it at all.

The usual cause is bundling schemas that are in different dialects.
[`bundle`](../../guides/bundling.md) makes a schema like this if the main schema is in
2019-09 and references a schema in another dialect.

There are three ways to fix it:

- Convert the outer schema to 2020-12, which allows any dialect inside it.
- Convert the embedded schema to 2019-09.
- Keep the two schemas in separate documents.

The rule also checks [custom dialects](../../extending/dialects.md) based on 2019-09. A
2019-09 schema and a schema in a custom dialect based on it are in different dialects.

These aren't reported:

- **A dialect change in 2020-12 or v1:** they allow any dialect in an embedded schema.
- **A dialect change in draft-04 through draft-07:** they don't allow `$schema` in an
  embedded schema at all, which [`misplaced-dialect`](misplaced-dialect.md) reports.

The rule has no options.

## Examples

### Reported

#### A draft-07 schema in a 2019-09 schema

```json
{
  "$schema": "https://json-schema.org/draft/2019-09/schema",
  "type": "object",
  "properties": {
    "address": { "$ref": "https://example.com/address" }
  },
  "$defs": {
    "address": {
      "$id": "https://example.com/address",
      "$schema": "http://json-schema.org/draft-07/schema#",
      "type": "string"
    }
  }
}
```

> '$schema' changes the dialect inside a 2019-09 schema, which other implementations might not support

### Not reported

#### The same dialect

```json
{
  "$schema": "https://json-schema.org/draft/2019-09/schema",
  "type": "object",
  "properties": {
    "address": { "$ref": "https://example.com/address" }
  },
  "$defs": {
    "address": {
      "$id": "https://example.com/address",
      "$schema": "https://json-schema.org/draft/2019-09/schema",
      "type": "string"
    }
  }
}
```

#### A draft-07 schema in a 2020-12 schema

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
      "$schema": "http://json-schema.org/draft-07/schema#",
      "type": "string"
    }
  }
}
```
