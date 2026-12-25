# `keyword-without-effect`

In `recommended`, as a warning.

A keyword that's the same as leaving it out, judging by what it lowers to:
its group always passes and doesn't annotate or mark anything. The rule
follows the schemas the keyword applies and counts a schema with no effect
as `true`, so it reports `properties: {}`, `required: []`, `minLength: 0`,
`uniqueItems: false`, `propertyNames: {}`, and `allOf: [{}]`.

It also reports a sibling that doesn't change how the keywords that read it
lower, like `minContains: 1` or draft-04's `exclusiveMaximum: false`.

Some keywords only mark particular properties or items as evaluated, like
`properties: { "a": true }`. Those are only reported if nothing in the
schema group reads the marks and the group isn't open. An `unevaluated*`
keyword in another document can read the marks of a schema it references,
which is a good reason to write one. Any subschema could be referenced
from another document, but the rule assumes only the root and definitions
are referenced. See `SchemaGroup`'s `open`.

A keyword that marks a property the schema group requires isn't reported
either, like `properties: { "name": true }` next to `required: ["name"]`.
It says the property is meant to have any value, which is what
[`required-property-not-defined`](required-property-not-defined.md) asks
for.

A keyword that applies a schema with no effect to every property or item
other keywords don't cover, like `additionalProperties: true`, marks them
all as evaluated. So, like `properties`, it's only reported if nothing can
read the marks, which is in a subschema. `empty-catch-all-schema` reports
it everywhere, so a schema that relies on those marks can turn that rule
off and still have this one report the ones without effect. Some other
rules report a keyword that has no effect because of its siblings, like
`contentSchema` without `contentMediaType`. This rule leaves unknown
keywords to `unknown-keyword` so that its `ignore` option works. An empty
array where a spec says it can't be empty, like `allOf: []`, is left to
[`empty-array`](empty-array.md), which reports it as an error.

The rule follows references, including into other documents, so a `$ref` to
a schema with no effect has no effect either. A reference it can't follow
counts as having an effect.

## Examples

### Reported

#### properties: {}

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {}
}
```

> 'properties' has no effect

#### Empty objects and arrays

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {},
  "patternProperties": {},
  "dependentRequired": {},
  "dependentSchemas": {},
  "required": [],
  "allOf": [{}]
}
```

> 'properties' has no effect
>
> 'patternProperties' has no effect
>
> 'dependentRequired' has no effect
>
> 'dependentSchemas' has no effect
>
> 'required' has no effect
>
> 'allOf' has no effect

#### Empty dependencies

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "dependencies": {}
}
```

> 'dependencies' has no effect

#### A catch-all in a subschema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
    "foo": { "additionalProperties": true }
  }
}
```

> 'additionalProperties' has no effect

### Not reported

#### A sibling that's read is used

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": { "a": true },
  "additionalProperties": false
}
```

#### A catch-all at the root

Another document's `unevaluatedProperties` could read its marks.
`empty-catch-all-schema` reports it.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "additionalProperties": true
}
```

#### Marks something in the group reads

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
                  "foo": {
                           "allOf": [{ "properties": { "a": true } }],
                           "unevaluatedProperties": false
                         }
                }
}
```
