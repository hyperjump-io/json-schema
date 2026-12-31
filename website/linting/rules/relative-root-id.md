# `relative-root-id`

In `recommended`, as a warning.

A relative `$id` at the root of a schema that has a URL, like `/user` instead of
`https://example.com/user`. In draft-04, the keyword is `id`.

A schema should be identified either by its `$id` or by the URL it was retrieved from. A
relative `$id` mixes the two. It's resolved against the URL, so the schema can end
up with an identifier that's neither the `$id` you see nor the URL you used. That's hard
to reason about, and it can lead to confusing bugs.

For example, if the schema at `https://example.com/schemas/user.json` has the `$id`
`/user`, its identifier is `https://example.com/user`. Its references are resolved
against that, so a `$ref` to `address.json` looks for
`https://example.com/address.json`, not the `address.json` next to the schema.

To fix it, choose one:

- To identify the schema by its `$id`, use an absolute URI.
- To identify it by its URL, remove the `$id`.

From draft-06 on, the specification says the `$id` at the root should be absolute.

These aren't reported:

- **A schema in a file:** a relative `$id` at the root is an error there, whether this
  rule is on or not, because it would identify the schema as a file.
- **A schema without an `$id`:** only its URL identifies it.
- **A relative `$id` in an embedded schema:** it's resolved against the `$id` of the
  schema it's in.
- **An `$id` that's only a fragment in draft-04 through draft-07:** it's an anchor, like
  `$anchor` in later dialects.

The rule applies to every dialect. It has no options.

## Examples

### Reported

#### A relative `$id`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "/user",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  }
}
```

> '/user' is relative, so the schema is identified partly by its '$id' and partly by where it was retrieved from

#### A relative `id` in draft-04

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "id": "user.schema.json",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  }
}
```

> 'user.schema.json' is relative, so the schema is identified partly by its 'id' and partly by where it was retrieved from

### Not reported

#### An absolute `$id`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://example.com/user",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  }
}
```

#### A relative `$id` in an embedded schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://example.com/user",
  "type": "object",
  "properties": {
    "address": { "$ref": "/address" }
  },
  "$defs": {
    "address": {
      "$id": "/address",
      "type": "string"
    }
  }
}
```
