# Rules

Every rule is in the `recommended` preset (see
[Choosing rules](../choosing-rules.md)), as a warning unless the table says
it's an error. Each rule's page explains why what it reports matters, lists
its options, and has examples of what it reports and what it doesn't.

## Rules for schemas

### Any keyword

| Rule | Reports |
| --- | --- |
| [`duplicate-array-items`](duplicate-array-items.md) | An item in `required`, `type`, `dependentRequired`, or another array that must be unique, that's equal to one before it. It's an error. |
| [`empty-array`](empty-array.md) | An empty `allOf`, `anyOf`, `oneOf`, `prefixItems`, or another array the specs say can't be empty. It's an error. |
| [`keyword-allows-nothing`](keyword-allows-nothing.md) | A keyword that nothing is valid against, like an empty `enum` or `type` or `allOf` with `false` |
| [`missing-sibling`](missing-sibling.md) | A keyword that has no effect without another one next to it: `then` or `else` without `if`, `minContains` or `maxContains` without `contains`, `contentSchema` without `contentMediaType`, or `additionalItems` without an `items` that's an array of schemas |
| [`no-effect`](no-effect.md) | A keyword or schema you could remove without changing anything, like `minLength: 0`, `additionalProperties: true`, or `{}` in `allOf` or `then` |
| [`unevaluated-without-effect`](unevaluated-without-effect.md) | `unevaluatedProperties` or `unevaluatedItems` when other keywords evaluate every property or item, like `additionalProperties: false`. It has no effect. |
| [`unknown-keyword`](unknown-keyword.md) | A property of a schema that isn't a keyword in its dialect, like a misspelled keyword or one from another dialect. The message suggests a keyword when one is spelled alike, or when another dialect calls it something else. The `ignore` option lists names not to report. |

### Types and values

| Rule | Reports |
| --- | --- |
| [`contradictory-types`](contradictory-types.md) | `type` keywords that apply to the same value but have no type in common, like `type` next to a `$ref` to a schema with another `type`, so nothing is valid. Also a property whose types have none in common, so it's never valid, and a schema in `anyOf` or `oneOf` that never matches. |
| [`duplicate-enum-values`](duplicate-enum-values.md) | A value in `enum` that's equal to one before it. It has no effect. |
| [`impossible-value`](impossible-value.md) | A `const` value or a value in `enum` that's never valid, because `type` doesn't allow it or another keyword rejects it, like `multipleOf` or `properties`. Also a schema in `anyOf` or `oneOf` that never matches because of its values. |
| [`invalid-default-or-example`](invalid-default-or-example.md) | A `default` value or a value in `examples` that isn't valid against its schema, or against a schema that gets it from another, like with `$ref` |
| [`keyword-for-disallowed-type`](keyword-for-disallowed-type.md) | A keyword or known format for one type of value, like `minimum`, `properties`, or the `date` format, where `type` doesn't allow that type, in the same schema or another that has to pass. It has no effect. |
| [`keyword-implied-by-value`](keyword-implied-by-value.md) | A keyword next to `const` or `enum` that allows every value, like `minLength` or `allOf`. It has no effect. |
| [`keyword-without-type`](keyword-without-type.md) | A keyword or known format for one type of value, like `properties`, `minimum`, or the `date` format, when no `type`, `const`, or `enum` says what type the value is. Values of other types are valid. |
| [`read-only-and-write-only`](read-only-and-write-only.md) | `readOnly` and `writeOnly` both `true` for the same value |
| [`single-type-array`](single-type-array.md) | `type` that's an array of one type, like `["string"]`, instead of the type on its own |
| [`single-value-enum`](single-value-enum.md) | `enum` with only one value. `const` says it more directly (draft-06 and later). |
| [`type-implied-by-value`](type-implied-by-value.md) | `type` that allows the `const` value or every value in `enum`. It has no effect. Turn it off if your tools need `type`. |

### Limits

| Rule | Reports |
| --- | --- |
| [`contradictory-limits`](contradictory-limits.md) | A lower limit above its upper limit, like `minimum` above `maximum` or `minLength` above `maxLength`, or limits with no integer or `multipleOf` multiple between them. Also `minItems` or `minProperties` above the number of items or properties allowed, more required properties than `maxProperties` allows, and `contains` with fewer items allowed than have to match. A schema in `anyOf` or `oneOf` is checked with the limits around it. |
| [`exclusive-limit-without-limit`](exclusive-limit-without-limit.md) | `exclusiveMaximum` without `maximum`, or `exclusiveMinimum` without `minimum`, in draft-04. It has no effect. It's an error. |
| [`fractional-limit-for-integer`](fractional-limit-for-integer.md) | A numeric limit or `multipleOf` that isn't an integer when `type` only allows integers. A limit is the same as an integer limit, and `multipleOf` is the same as an integer or has no effect. |
| [`multiple-of-one`](multiple-of-one.md) | `multipleOf: 1` when `type` allows numbers, where `type: "integer"` says it more clearly. Also when `type` only allows integers, where it has no effect. |
| [`redundant-limit`](redundant-limit.md) | A limit that has no effect, because another is tighter, like `maximum` with a lower `exclusiveMaximum`, or with a lower `maximum` in the schema `$ref` refers to. Also `minProperties` that's no more than the number of required properties, and other limits on how many items or properties there are that are already met. |
| [`single-value-range`](single-value-range.md) | `minimum` and `maximum` with the same value when `type` only allows numbers. `const` says it more directly, or `enum` in draft-04. |
| [`unsafe-integer-limit`](unsafe-integer-limit.md) | A limit beyond ±2⁵³ - 1 when `type` only allows integers. Implementations that use doubles might compare it inexactly. |

### Strings

| Rule | Reports |
| --- | --- |
| [`unportable-pattern`](unportable-pattern.md) | A `pattern`, or a pattern in `patternProperties`, with syntax that some regular expression engines don't support, like a lookahead |

### Objects

| Rule | Reports |
| --- | --- |
| [`contradictory-required`](contradictory-required.md) | A required property that another keyword doesn't allow, like `additionalProperties: false`. No object is valid, or none is when the property is required, like in `then`. |
| [`impossible-property`](impossible-property.md) | A property no valid object can have, because an object with it needs more properties than `maxProperties` allows. For example, a property that a `dependentRequired` depends on. |
| [`property-names-type`](property-names-type.md) | `type` in a `propertyNames` schema, or a keyword or value for something other than strings, like `minimum`. Property names are always strings. |
| [`redundant-required`](redundant-required.md) | A property that's required again where it's already required, like in `dependentRequired`, `then`, or `anyOf`. Requiring it there has no effect. |
| [`unconditional-dependency`](unconditional-dependency.md) | A dependency in `dependentRequired`, `dependentSchemas`, or `dependencies` on a property that's already required, so it always applies. Also an `if` that only requires required properties. |
| [`undefined-required`](undefined-required.md) | A required property that isn't defined in `properties` or `patternProperties` by any schema that applies to the same object. It's often a typo. |

### Arrays

| Rule | Reports |
| --- | --- |
| [`contains-never-fails`](contains-never-fails.md) | `minContains: 0` next to `contains` without `maxContains`, so any number of items can match, even none |

### Combining schemas

| Rule | Reports |
| --- | --- |
| [`contradictory-not`](contradictory-not.md) | `not` that rejects everything the other keywords allow, like `not: { "required": ["id"] }` next to a `$ref` to a schema that requires `id`. Nothing is valid, or nothing matches the schema in `anyOf` or `oneOf` it contradicts. |
| [`covered-one-of`](covered-one-of.md) | A schema in `oneOf` that allows nothing another one doesn't, or that's a copy of one before it. A value it matches always fails. |
| [`exclusive-one-of`](exclusive-one-of.md) | A `oneOf` whose schemas can't match the same value. `anyOf` means the same. |
| [`mergeable-schemas`](mergeable-schemas.md) | A schema in `allOf`, or alone in `anyOf` or `oneOf`, whose keywords can be moved into the schema it's in without changing what's valid |
| [`redundant-schema`](redundant-schema.md) | A schema in `anyOf` that allows nothing another one doesn't, or in `allOf` that allows everything another one does, or a copy of another one. It has no effect. |

### Conditions

| Rule | Reports |
| --- | --- |
| [`false-then-else`](false-then-else.md) | `then` or `else` that allows nothing when `not` or the `if` schema would say the same thing. Also `then` and `else` that both allow nothing, so nothing is valid. |
| [`if-without-then-else`](if-without-then-else.md) | `if` without `then` or `else` |

### References and identifiers

| Rule | Reports |
| --- | --- |
| [`ignored-ref-siblings`](ignored-ref-siblings.md) | A property next to `$ref` in draft-04 through draft-07, where `$ref` replaces the whole schema |
| [`reference-by-location`](reference-by-location.md) | A `$ref` that finds a schema by its file or by a JSON Pointer into an embedded resource instead of by the schema's `$id` |
| [`reference-without-target`](reference-without-target.md) | A `$ref` that doesn't find a schema, such as a file that doesn't exist or a JSON Pointer that doesn't point to anything. It's an error. |
| [`relative-root-id`](relative-root-id.md) | A relative `$id` at the root of a schema that has a URL, like `/user`. The schema is then identified partly by its `$id` and partly by its URL. |
| [`schema-applies-itself`](schema-applies-itself.md) | A schema that applies itself to the same value, like `{ "$ref": "#" }`. It can't be compiled, or validating fails when a value leads to it. It's an error. |

### Dialects

| Rule | Reports |
| --- | --- |
| [`embedded-dialect-change`](embedded-dialect-change.md) | An embedded schema resource whose `$schema` names a different dialect from the schema it's in, in 2019-09 and custom dialects based on it |
| [`implicit-dialect`](implicit-dialect.md) | A root schema without `$schema`, or with one that's next to a `$ref` in draft-04 through draft-07. Other tools might not know the dialect. |
| [`inexact-dialect`](inexact-dialect.md) | A `$schema` that other implementations might not recognize, because it isn't exactly its dialect's URI, like draft-07's without the `#` |
| [`misplaced-dialect`](misplaced-dialect.md) | `$schema` where it's ignored, or might be: in a schema without `$id`, or anywhere but the document's root in draft-04 through draft-07. It's an error. |
| [`misplaced-vocabulary`](misplaced-vocabulary.md) | `$vocabulary` in a subschema, where it's ignored (2019-09 and 2020-12). It's an error. |
| [`unsupported-vocabulary`](unsupported-vocabulary.md) | A vocabulary that a custom dialect requires, but that isn't in your configuration, so schemas can't use the dialect (2019-09 and 2020-12) |

## Rules for instances

These rules lint an instance against its schema (see
[Linting instances](../README.md#linting-instances)).

| Rule | Reports |
| --- | --- |
| [`deprecated-value`](deprecated-value.md) | A value that a schema the instance passes says is `deprecated` |
| [`invalid-content`](invalid-content.md) | A string that isn't in its `contentEncoding`, like base64, or isn't JSON or a JSON Web Token when its `contentMediaType` says it is |
| [`invalid-format`](invalid-format.md) | A value that isn't in its `format`, where `format` doesn't validate, like in 2020-12 |
| [`unknown-value`](unknown-value.md) | A property or item that no schema the instance passes describes, like a misspelled property name |

## Options

A rule with options takes them after the severity:

```typescript
import unknownKeyword from "@hyperjump/json-schema/lint/rules/unknown-keyword";

const plugins = [[unknownKeyword, ["warn", { ignore: ["markdownDescription"] }]]];
```
