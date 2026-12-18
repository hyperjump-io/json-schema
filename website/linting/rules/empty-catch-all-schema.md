# `empty-catch-all-schema`

In `recommended`, as a warning.

A keyword that applies a schema with no effect to every property or item
that other keywords don't cover, like `additionalProperties: true`,
`items: {}`, or `unevaluatedProperties: true`. It's found from what the
keyword lowers to, so a custom keyword that does the same is reported too.
[`keyword-without-effect`](keyword-without-effect.md) also reports one in a
subschema, where nothing can read what it marks.

It still marks what it applies to as evaluated, so removing it can change
what an `unevaluated*` keyword allows. Relying on that is a mistake, so
it's reported anyway. If a schema does rely on it, turn the rule off for
that schema.

## Examples

### Reported

#### `additionalProperties: true`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "additionalProperties": true
}
```

> 'additionalProperties' has a schema that allows everything, which is the same as leaving it out

#### Items and unevaluated keywords

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "prefixItems": [{ "type": "string" }],
  "items": true,
  "unevaluatedItems": {},
  "unevaluatedProperties": true
}
```

> 'items' has a schema that allows everything, which is the same as leaving it out
>
> 'unevaluatedItems' has a schema that allows everything, which is the same as leaving it out
>
> 'unevaluatedProperties' has a schema that allows everything, which is the same as leaving it out

#### `items` and `additionalItems` in 2019-09

```json
{
  "$schema": "https://json-schema.org/draft/2019-09/schema",
  "items": [{ "type": "string" }],
  "additionalItems": true
}
```

> 'additionalItems' has a schema that allows everything, which is the same as leaving it out

### Not reported

#### A schema with an effect

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "additionalProperties": { "type": "string" }
}
```

#### A reference to a schema with no effect

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "additionalProperties": { "$ref": "#/$defs/a" },
  "$defs": { "a": { "type": "string" } }
}
```
