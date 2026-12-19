# `unknown-value`

In `recommended`, as a warning.

A rule for instances. A property or item of an instance that no schema it
passes describes. A property is usually a misspelling, like `nmae` for
`name`. Where the schema allows other properties, a misspelled one is
valid, so validating doesn't catch it.

A property is described if a schema the instance passes evaluates it:
`properties`, `patternProperties`, or `additionalProperties`, including
`additionalProperties: true`, and any keyword that evaluates properties
the same way. It's what `unevaluatedProperties` would see. Where the
schema says `unevaluatedProperties: false` or `additionalProperties:
false`, it's already an error, so there's nothing for this rule to find.

An item is described the same way, if a schema the instance passes
evaluates it: `prefixItems`, `items`, `contains`, and any keyword that
evaluates items the same way, including `items: true`. It's what
`unevaluatedItems` would see.

The properties of an object that nothing describes, like one whose schema
is only `{ "type": "object" }`, are all reported. Add
`additionalProperties: true` to say any property is expected. Likewise,
the items of an array whose schema is only `{ "type": "array" }` are all
reported. Add `items: true` to say any item is expected.

Only the value nothing describes is reported, not the properties or items
in it.

The instance's top-level `$schema` isn't reported, because it names the
instance's schema. An invalid instance isn't annotated, so this rule
reports nothing until its errors are fixed. It has no options.

## Examples

### Reported

#### A misspelled property

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": { "name": { "type": "string" } }
}
```

```json instance
{ "nmae": "Jason" }
```

> The schema doesn't describe 'nmae'

#### A property of an object nothing describes

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "metadata": { "type": "object" } }
}
```

```json instance
{ "metadata": { "owner": "Jason" } }
```

> The schema doesn't describe 'owner'

#### An item past the ones the schema describes

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "prefixItems": [{ "type": "number" }, { "type": "number" }]
}
```

```json instance
[1, 2, 3]
```

> The schema doesn't describe item 2

### Not reported

#### A property the schema describes

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "name": { "type": "string" } }
}
```

```json instance
{ "name": "Jason" }
```

#### Any property is expected

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
    "metadata": { "type": "object", "additionalProperties": true }
  }
}
```

```json instance
{ "metadata": { "owner": "Jason" } }
```

#### Any item is expected

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
    "tags": { "type": "array", "items": true }
  }
}
```

```json instance
{ "tags": ["new", "sale"] }
```
