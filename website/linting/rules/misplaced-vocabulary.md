# `misplaced-vocabulary`

In `recommended`, as an error.

A `$vocabulary` in a subschema. `$vocabulary` chooses which keywords a
[custom dialect](../../guides/dialects.md#custom-dialects) has, and it belongs at the
root of the dialect's meta-schema. In a subschema, it's ignored, and the specification
doesn't allow it there.

To fix it, remove the `$vocabulary`. If you meant to define a custom dialect, move
the `$vocabulary` to the root of its own document, and give that document an `$id` that
your schemas can use as their `$schema`.

These aren't reported:

- **`$vocabulary` in an embedded schema:** a schema with an `$id` can be a meta-schema
  that was bundled. This implementation only finds a meta-schema that's a document of its
  own, so you can't use an embedded one as a `$schema`.
- **`$vocabulary` in v1 and draft-04 through draft-07:** they don't have the keyword. It's
  an error in v1, and [`unknown-keyword`](unknown-keyword.md) reports it in the drafts.

The rule applies to 2019-09, 2020-12, and
[custom dialects](../../extending/dialects.md) that have `$vocabulary`. It has no
options.

## Examples

### Reported

#### In a subschema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": {
      "$vocabulary": {
        "https://json-schema.org/draft/2020-12/vocab/core": true
      },
      "type": "string"
    }
  }
}
```

> '$vocabulary' is ignored, because it's in a subschema

### Not reported

#### At the root of a meta-schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://example.com/meta-schema",
  "$vocabulary": {
    "https://json-schema.org/draft/2020-12/vocab/core": true,
    "https://json-schema.org/draft/2020-12/vocab/validation": true
  },
  "$dynamicAnchor": "meta",
  "$ref": "https://json-schema.org/draft/2020-12/schema"
}
```

#### At the root of an embedded meta-schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "https://example.com/meta-schema",
  "$defs": {
    "meta-schema": {
      "$id": "https://example.com/meta-schema",
      "$vocabulary": {
        "https://json-schema.org/draft/2020-12/vocab/core": true
      },
      "type": ["object", "boolean"]
    }
  }
}
```
