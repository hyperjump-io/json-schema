# `keyword-allows-nothing`

In `recommended`, as a warning.

A keyword that nothing is valid against, so the schema it's in fails every
instance. That's what `false` is for, so this is more likely a mistake or
something missing. Examples are:

- An empty `enum` or `type`
- `allOf` with a schema that allows nothing, like `false` or
  `{ "type": "string", "const": 1 }`
- `anyOf` where every schema allows nothing

It's found from what the keyword lowers to, so custom keywords are covered
too.

Only the schemas in the keyword's own value are followed. A `$ref` to a
schema that allows nothing is often on purpose, so it isn't reported.
Neither is a keyword that only rejects some properties or items, like
`items: false` or `additionalProperties: false`. `not: {}` isn't reported
either, because it's a common way to say "nothing" on purpose.

The specs say `enum` should have at least one value. Where a spec says
an array must have one, like `enum` in draft-04 or `type` and `anyOf` in
v1, [`empty-array`](empty-array.md) reports it as an error instead. It
has no options.

## Examples

### Reported

#### An empty enum

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "enum": []
}
```

> 'enum' is empty, so nothing is valid against it

#### An empty type

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": []
}
```

> 'type' is empty, so nothing is valid against it

#### `allOf` with a schema that allows nothing

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "allOf": [{ "type": "string" }, false]
}
```

> 'allOf' allows nothing, so nothing is valid against it

### Not reported

#### An enum with values

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "enum": [null]
}
```

#### An empty enum in draft-04, which empty-array reports

```json
{ "$schema": "http://json-schema.org/draft-04/schema#", "enum": [] }
```

#### A reference to a schema that allows nothing

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "#/$defs/never",
  "$defs": { "never": false }
}
```
