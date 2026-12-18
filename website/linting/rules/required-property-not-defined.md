# `required-property-not-defined`

In `recommended`, as a warning.

A property in `required` that isn't defined in `properties` or
`patternProperties` by any schema that can apply to the same object. Any
value is allowed for it, and it's often a typo, like `"nmae"` for
`"name"`. The properties in `dependentRequired` and `dependencies` are
checked the same way: the ones they depend on, and the ones they
require.

The schemas that can apply to the same object are the ones connected to it,
in either direction, by keywords that apply a schema in place, like
`allOf`, `anyOf`, and `if`. References connect schemas too, in either
direction, within the document. So `required` in an `anyOf` is defined by
`properties` next to the `anyOf`, and a schema in `$defs` is defined by the
schemas that reference it.

References to another document are followed, but references from another
document to this one aren't known. So some groups of schemas aren't
reported: ones that define no properties and could be referenced from
elsewhere, like the root or a schema in `$defs`. They're probably meant to
be combined with a schema that does define properties.

`additionalProperties` and `unevaluatedProperties` define every property.
These aren't reported:

- A group with a reference that can't be followed, like `$dynamicRef` or a
  reference to a document that can't be retrieved
- `required` in a `not`, which requires a property to be missing

A `required` in an `if` tests whether a property is there instead of
requiring it, and so does a property that `dependentRequired` or
`dependencies` depends on. They're reported the same way, because the
property can still have any value, and it might be a typo.

A required property that isn't allowed is reported by
`required-property-not-allowed`. It has no options.

## Examples

### Reported

#### Not in properties

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "name": true },
  "required": ["nmae"]
}
```

> 'nmae' isn't defined by 'properties' or 'patternProperties', so it can have any value

#### `patternProperties`, with the `u` flag

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "patternProperties": { "^\\p{L}$": {} },
  "required": ["é", "ab"]
}
```

> 'ab' isn't defined by 'properties' or 'patternProperties', so it can have any value

#### `required` in `anyOf` is defined by the schema the `anyOf` is in

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "a": {} },
  "anyOf": [{ "required": ["a"] }, { "required": ["c"] }]
}
```

> 'c' isn't defined by 'properties' or 'patternProperties', so it can have any value

#### `required` in `if`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "a": { "type": "string" } },
  "if": { "required": ["b"] },
  "then": { "properties": { "a": { "minLength": 1 } } }
}
```

> 'b' isn't defined by 'properties' or 'patternProperties', so it can have any value

#### `dependentRequired`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "card": { "type": "string" } },
  "dependentRequired": { "card": ["adress"] }
}
```

> 'adress' isn't defined by 'properties' or 'patternProperties', so it can have any value

### Not reported

#### `additionalProperties` or `unevaluatedProperties` defines the rest

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "a": {} },
  "additionalProperties": { "type": "string" },
  "required": ["b"]
}
```

#### `required` in `anyOf` is defined by the schema the `anyOf` is in

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "a": {}, "b": {} },
  "anyOf": [{ "required": ["a"] }, { "required": ["b"] }]
}
```
