# `ignored-ref-siblings`

In `recommended`, as a warning.

A property next to `$ref` in draft-04 through draft-07. In those dialects, `$ref`
replaces the whole schema, so everything next to it is ignored:

- **Keywords, like `minLength`:** they aren't checked, so values you meant to reject are
  valid.
- **Annotations, like `description`:** some tools show them anyway, but others follow
  the specification and don't.
- **`definitions`:** its schemas can't be found, so a reference to one of them doesn't
  work, even from the `$ref` next to it.
- **`$id`:** it doesn't change what the `$ref` is relative to, and a reference to it
  doesn't find the schema.

If you don't need the property, remove it. If you do, put the `$ref` in `allOf`, so the
property isn't next to it anymore. You can also change the schema to 2019-09 or later,
where `$ref` works together with the keywords next to it.

These aren't reported:

- **`$schema`:** this implementation uses it. Others might not, which
  [`implicit-dialect`](implicit-dialect.md) reports at the root, and
  [`misplaced-dialect`](misplaced-dialect.md) reports anywhere else.
- **`$comment`:** a comment never has an effect. A
  [configuration comment](../configuration-comments.md) works next to a `$ref`.

The rule applies only to draft-04 through draft-07.

## Options

`ignoreAnnotations` turns off reporting annotations, like `title`, `description`, and
`default`. It's `false` by default. Use it if the tools you use show the annotations
next to a `$ref`.

```typescript
import ignoredRefSiblings from "@hyperjump/json-schema/lint/rules/ignored-ref-siblings";

const plugins = [[ignoredRefSiblings, ["warn", { ignoreAnnotations: true }]]];
```

A property that isn't a keyword in the dialect, like `markdownDescription`, is still
reported, because it might be a misspelling. So is `format`, because these dialects
validate it, unless you've [turned that off](../../guides/formats.md).

## Examples

### Reported

#### A keyword next to `$ref`

An empty `nickname` is valid, because `minLength` is ignored.

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "nickname": { "$ref": "#/definitions/name", "minLength": 1 }
  },
  "definitions": {
    "name": { "type": "string", "maxLength": 50 }
  }
}
```

> 'minLength' is ignored, because '$ref' replaces the schema it's in

#### Annotations next to `$ref`

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "shipping": {
      "title": "Shipping address",
      "description": "Where to send the order",
      "$ref": "#/definitions/address"
    }
  },
  "definitions": {
    "address": {
      "type": "object",
      "properties": {
        "city": { "type": "string" }
      }
    }
  }
}
```

> 'title' is ignored, because '$ref' replaces the schema it's in
>
> 'description' is ignored, because '$ref' replaces the schema it's in

#### `definitions` next to `$ref`

Some tools generate schemas like this. The `$ref` doesn't find `user`, so the schema
doesn't work.

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "$ref": "#/definitions/user",
  "definitions": {
    "user": {
      "type": "object",
      "properties": {
        "name": { "type": "string" }
      }
    }
  }
}
```

> 'definitions' is ignored, because '$ref' replaces the schema it's in, so its schemas can't be found

### Not reported

#### `$ref` in `allOf`

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "nickname": {
      "description": "What to call the user",
      "allOf": [{ "$ref": "#/definitions/name" }],
      "minLength": 1
    }
  },
  "definitions": {
    "name": { "type": "string", "maxLength": 50 }
  }
}
```

#### `definitions` next to `allOf`

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "allOf": [{ "$ref": "#/definitions/user" }],
  "definitions": {
    "user": {
      "type": "object",
      "properties": {
        "name": { "type": "string" }
      }
    }
  }
}
```

#### A keyword next to `$ref` in 2020-12

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "nickname": { "$ref": "#/$defs/name", "minLength": 1 }
  },
  "$defs": {
    "name": { "type": "string", "maxLength": 50 }
  }
}
```
