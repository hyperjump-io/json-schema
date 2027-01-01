# `misplaced-dialect`

In `recommended`, as an error.

A `$schema` in a place where the specification doesn't allow it. It's either ignored, or
might be in another implementation, and then the schema has the dialect of the schema
it's in. Its keywords might mean something different there, or not exist.

Where `$schema` is allowed depends on the dialect of the outer schema:

- **In 2019-09 and later:** at the root of the document, and in an embedded schema, which
  is one that has an `$id`.
- **In draft-04 through draft-07:** only at the root of the document. This implementation
  uses one in an embedded schema or next to a `$ref`, but others might not.

If the `$schema` is for the same dialect as the outer schema, remove it, because it
doesn't change anything. If it's for a different dialect:

- In 2019-09 and later, add an `$id`.
- In draft-04 through draft-07, move the schema to its own document, and use a `$ref` to
  refer to it. You can also convert the outer schema to 2020-12, which allows any dialect
  in an embedded schema.

These aren't reported:

- **A different dialect in a schema embedded in 2019-09:** it's allowed, but might not
  work everywhere. [`embedded-dialect-change`](embedded-dialect-change.md) reports it.
- **`$schema` next to a `$ref` at the root:** [`implicit-dialect`](implicit-dialect.md)
  reports it in draft-04 through draft-07.

The rule applies to every dialect, including
[custom dialects](../../extending/dialects.md). It has no options.

## Examples

### Reported

#### In a schema without `$id`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "type": "string"
    }
  }
}
```

> '$schema' is ignored, because the schema it's in doesn't have '$id'

#### In an embedded schema in draft-07

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "address": { "$ref": "https://example.com/address" }
  },
  "definitions": {
    "address": {
      "$id": "https://example.com/address",
      "$schema": "https://json-schema.org/draft/2020-12/schema",
      "type": "string"
    }
  }
}
```

> '$schema' might be ignored, because it isn't at the root of the document

#### In a schema without `$id` in draft-07

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "name": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "type": "string"
    }
  }
}
```

> '$schema' is ignored, because it isn't at the root of the document

### Not reported

#### In an embedded schema in 2020-12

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
