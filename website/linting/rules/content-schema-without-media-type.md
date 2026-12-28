# `content-schema-without-media-type`

In `recommended`, as a warning.

`contentSchema` without `contentMediaType`. `contentSchema` describes what's
inside a string, like JSON that's been serialized, and `contentMediaType` says
what kind of content that is. Without it, tools that read `contentSchema`
should ignore it.

To fix it, add `contentMediaType`, which is usually `application/json`. If the
value is JSON itself, not a string with JSON in it, describe it with keywords
like `type` and `properties` instead. Validation doesn't check a string's
content, even with both keywords.

`contentMediaType` has to be in the same schema. One in `allOf` or behind a
`$ref` doesn't count, and `contentEncoding` isn't enough, because it only says
how the content is encoded.

The rule applies to 2019-09 and later, which have `contentSchema`. It has no
options.

## Examples

### Reported

#### `contentSchema` without `contentMediaType`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "payload": {
      "type": "string",
      "contentSchema": {
        "type": "object",
        "required": ["event"]
      }
    }
  }
}
```

> 'contentSchema' has no effect without 'contentMediaType'

### Not reported

#### `contentSchema` with `contentMediaType`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "payload": {
      "type": "string",
      "contentMediaType": "application/json",
      "contentSchema": {
        "type": "object",
        "required": ["event"]
      }
    }
  }
}
```
