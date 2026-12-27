# `misplaced-vocabulary`

In `recommended`, as an error.

`$vocabulary` in a subschema, in 2019-09 and 2020-12. It says which
vocabularies a meta-schema's dialect has. The specs say it belongs at the
root of a meta-schema and must not appear in subschemas.

This implementation ignores it in a subschema. Other implementations might
not accept it, so it's an error in the recommended preset. It has no
options.

It isn't reported at the root of an embedded schema with an `$id`, because
that's where it is when a meta-schema is bundled. This implementation only
finds a meta-schema that's a document of its own, so an embedded one doesn't
define a dialect that a `$schema` can use.

## Examples

### Reported

#### In a subschema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
    "foo": {
      "$vocabulary": { "https://json-schema.org/draft/2020-12/vocab/core": true }
    }
  }
}
```

> '$vocabulary' is only allowed at the root of a schema resource. It's ignored.

### Not reported

#### At the root of an embedded resource

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$defs": {
    "meta": {
      "$id": "https://example.com/meta",
      "$vocabulary": { "https://json-schema.org/draft/2020-12/vocab/core": true }
    }
  }
}
```

#### At the root

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$vocabulary": { "https://json-schema.org/draft/2020-12/vocab/core": true }
}
```
