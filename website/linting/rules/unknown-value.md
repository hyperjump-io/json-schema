# `unknown-value`

In `recommended`, as a warning.

A property or item in an instance that its schema doesn't describe. It's usually a
misspelled property name, like `nmae` for `name`. Validation doesn't catch it if the
schema allows other properties, because then the instance is valid.

To fix it:

- **If the name is wrong,** correct it. The message suggests a name if the schema has one
  that's close.
- **If the value is right,** describe it in the schema. Add a property to `properties`, or
  use `additionalProperties` if it can have any name. For an array, use `items`.

If the schema doesn't describe any of an object's properties, or any of an array's items,
there's one warning for the whole object or array.

These aren't reported:

- **What's in a value that can be anything:** if the value's schema only has annotations,
  like a `description`, it can be any JSON.
- **What's in a value that the schema spells out:** `const` and `enum` already have the
  whole value.
- **What's in an unknown value:** only the value itself is reported.
- **The `$schema` at the root of the instance:** it's how the instance says which schema it
  uses.
- **Anything in an invalid instance:** fix its validation errors first. That includes
  schemas with `additionalProperties: false` or `unevaluatedProperties: false`, where an
  unknown property is an error.

The rule applies to every dialect. In 2019-09, `contains` doesn't describe items, the same
as for `unevaluatedItems`. It has no options.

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

> The schema doesn't describe 'nmae'. Did you mean 'name'?

#### An object whose properties aren't described

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "metadata": { "type": "object" }
  }
}
```

```json instance
{ "metadata": { "owner": "Jason", "team": "Docs" } }
```

> The schema doesn't describe this object's properties

#### An extra item

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "array",
  "prefixItems": [
    { "description": "Latitude", "type": "number" },
    { "description": "Longitude", "type": "number" }
  ]
}
```

```json instance
[40.7, -74, 10]
```

> The schema doesn't describe item 2

### Not reported

#### Properties with any name

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "metadata": {
      "type": "object",
      "additionalProperties": { "type": "string" }
    }
  }
}
```

```json instance
{ "metadata": { "owner": "Jason", "team": "Docs" } }
```

#### A value that can be anything

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "payload": { "description": "The event's data, which can be any JSON" }
  }
}
```

```json instance
{ "payload": { "id": 42, "tags": ["new"] } }
```
