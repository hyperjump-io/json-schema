# `reference-without-target`

In `recommended`, as an error.

A reference that doesn't find a schema. It's an error rather than a warning because a
schema that uses a reference like this doesn't compile, so it can't validate anything.
A broken reference in a definition that nothing uses is reported too, because the
definition stops working as soon as something uses it.

The message says what's missing. These are the usual causes:

- **A typo, or a definition that was renamed or removed:** use the name the definition
  has now.
- **A wrong path to a file:** a path is relative to the schema it's in. If that schema
  has an `$id`, the path is relative to the `$id`.
- **A keyword the dialect doesn't have:** for example, nothing in `definitions` is a
  schema in 2020-12, where the keyword is `$defs`.
  [`unknown-keyword`](unknown-keyword.md) reports the keyword too.
- **A missing slash:** `#$defs/user` looks for an anchor named `$defs/user`. The JSON
  Pointer is `#/$defs/user`.
- **A definition next to a `$ref`:** in draft-04 through draft-07, everything next to a
  `$ref` is ignored. Move the definition to a schema without a `$ref`.

These aren't reported:

- **A schema that can't be checked:** for example, one at a URL that
  [`allowRetrieval`](../../guides/retrieval.md) doesn't allow.
- **A schema that has errors of its own:** the reference finds it, and linting that
  schema reports the errors.

The rule checks `$ref` in every dialect, and `$dynamicRef` in 2020-12. It has no options.

## Examples

### Reported

#### A definition that doesn't exist

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "shipping": { "$ref": "#/$defs/adress" }
  },
  "$defs": {
    "address": { "type": "string" }
  }
}
```

> The reference doesn't find a schema, because there's no 'adress' in '#/$defs'

#### `definitions` in 2020-12

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "shipping": { "$ref": "#/definitions/address" }
  },
  "definitions": {
    "address": { "type": "string" }
  }
}
```

> The reference doesn't find a schema, because '#/definitions/address' isn't a schema

#### A JSON Pointer without its first slash

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "shipping": { "$ref": "#$defs/address" }
  },
  "$defs": {
    "address": { "type": "string" }
  }
}
```

> The reference doesn't find a schema, because there's no '$defs/address' anchor in this schema

#### A definition next to a `$ref` in draft-07

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "$ref": "#/definitions/address",
  "definitions": {
    "address": { "type": "string" }
  }
}
```

> The reference doesn't find a schema, because everything next to the '$ref' in this schema is ignored

### Not reported

#### A definition that exists

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "shipping": { "$ref": "#/$defs/address" }
  },
  "$defs": {
    "address": { "type": "string" }
  }
}
```

#### An anchor that exists

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "shipping": { "$ref": "#address" }
  },
  "$defs": {
    "address": { "$anchor": "address", "type": "string" }
  }
}
```
