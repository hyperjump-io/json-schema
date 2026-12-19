# `deprecated-value`

In `recommended`, as a warning.

A rule for instances. A value of an instance that a schema it passes says
is deprecated, with `deprecated: true`. The value is valid, but the schema
says it might go away, so whatever reads the instance might stop accepting
it.

A property is reported at its name, which editors show struck through. An
item, or the whole instance, is reported at its value.

One schema that says `true` is enough, even if another says `false`. A
schema the value doesn't pass doesn't count, like a deprecated branch of an
`anyOf` that the value doesn't match. A value inside a deprecated one isn't
reported unless its own schema says it's deprecated.

`deprecated` is a keyword in 2019-09, 2020-12, and v1. An invalid instance
isn't annotated, so this rule reports nothing until its errors are fixed.
It has no options.

## Examples

### Reported

#### A deprecated property

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
    "name": { "type": "string" },
    "nickname": { "type": "string", "deprecated": true }
  }
}
```

```json instance
{ "name": "Jason", "nickname": "Jay" }
```

> 'nickname' is deprecated

#### A deprecated item

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "prefixItems": [{ "type": "string" }, { "deprecated": true }]
}
```

```json instance
["a", "b"]
```

> This value is deprecated

### Not reported

#### A schema the value doesn't pass

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
    "id": {
      "anyOf": [
        { "type": "integer", "deprecated": true },
        { "type": "string" }
      ]
    }
  }
}
```

```json instance
{ "id": "a1" }
```

#### A deprecated property that isn't used

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
    "name": { "type": "string" },
    "nickname": { "type": "string", "deprecated": true }
  }
}
```

```json instance
{ "name": "Jason" }
```
