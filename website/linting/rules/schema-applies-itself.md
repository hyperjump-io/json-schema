# `schema-applies-itself`

In `recommended`, as an error.

A schema that applies itself to the same value. It can do it directly or
through other schemas. Validating a value against it never ends, because
each time the schema is applied it applies itself again. A reference back to the schema
it's in is the usual cause, and it's usually meant to point somewhere
else.

A schema that always applies itself can't be compiled. The rule also
reports one that only does it for some values, like a reference back to
the schema in `then`, or in `anyOf` after another schema. That one
compiles, and validating fails when a value leads to it.

A schema that applies itself to a property or an item isn't reported.
That's how a schema describes a tree, and it ends when the value does.
References are followed into other documents. What a `$dynamicRef`
applies isn't known until a value is validated, so it isn't followed.

It needs the schema to be resolved first with `jsonSchemaResolve`.
Otherwise it does nothing. It has no options.

## Examples

### Reported

#### A reference to the schema it's in

```json
{ "$schema": "https://json-schema.org/draft/2020-12/schema", "$ref": "#" }
```

> This schema applies itself to the same value, so validating with it never ends

#### Schemas that apply each other

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "#/$defs/a",
  "$defs": {
    "a": { "$ref": "#/$defs/b" },
    "b": { "$ref": "#/$defs/a" }
  }
}
```

> This schema applies itself to the same value, so validating with it never ends

#### Only for some values

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "if": { "type": "object" },
  "then": { "$ref": "#" }
}
```

> This schema can apply itself to the same value, and validating never ends when it does

### Not reported

#### A schema that applies itself to a property

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "children": { "type": "array", "items": { "$ref": "#" } }
  }
}
```
