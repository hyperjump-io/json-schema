# `reference-by-location`

In `recommended`, as a warning.

A `$ref` that finds a schema by where it is, even though the schema has an `$id`. For
example, this is `common.schema.json`:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://example.com/common",
  "type": "string"
}
```

A `$ref` to `common.schema.json` finds it by its file's path. A `$ref` to
`https://example.com/common` finds it by its identifier. The same goes for a schema with
an `$id` that's:

- At a URL that isn't its `$id`
- Inside another schema, when a JSON Pointer goes to it or into it, like
  `#/$defs/address`

To fix it, change the `$ref` to the identifier in the message. If the `$ref` goes to
something inside the schema, the identifier ends with a JSON Pointer that starts from
the schema with the `$id`.

A schema's identifier stays the same wherever you put it, but its location doesn't:

- If you move the schema, the reference breaks.
- [`bundle`](../../guides/bundling.md) throws an error if a reference finds a file by
  its path and the file has an `$id`.
- The specification lets tools not support a JSON Pointer that goes into a schema with
  its own `$id`, so it might not work everywhere.
- If something else uses the schema by its `$id`, you can end up with two copies of it
  that don't match.

These aren't reported:

- **A schema without an `$id`:** its location is the only way to find it.
- **A schema that can't be found by its `$id`:** for example, a file that isn't in a
  [registry](../../guides/loading-schemas.md). Changing the reference would break it.
- **A reference that doesn't find a schema:**
  [`reference-without-target`](reference-without-target.md) reports it.

The rule applies to every dialect. It has no options.

## Examples

### Reported

#### A JSON Pointer to a schema with an `$id`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "shipping": { "$ref": "#/$defs/address" }
  },
  "$defs": {
    "address": {
      "$id": "https://example.com/address",
      "type": "object",
      "properties": {
        "street": { "type": "string" }
      }
    }
  }
}
```

> The reference finds the schema by where it is, not by its identifier, 'https://example.com/address'

#### A JSON Pointer into a schema with an `$id`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "street": { "$ref": "#/$defs/address/properties/street" }
  },
  "$defs": {
    "address": {
      "$id": "https://example.com/address",
      "type": "object",
      "properties": {
        "street": { "type": "string" }
      }
    }
  }
}
```

> The reference finds the schema by where it is, not by its identifier, 'https://example.com/address#/properties/street'

### Not reported

#### The schema's identifier

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "shipping": { "$ref": "https://example.com/address" }
  },
  "$defs": {
    "address": {
      "$id": "https://example.com/address",
      "type": "object",
      "properties": {
        "street": { "type": "string" }
      }
    }
  }
}
```

#### A schema without an `$id`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "shipping": { "$ref": "#/$defs/address" }
  },
  "$defs": {
    "address": {
      "type": "object",
      "properties": {
        "street": { "type": "string" }
      }
    }
  }
}
```
