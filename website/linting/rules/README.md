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
| [`no-effect`](no-effect.md) | A keyword or schema you could remove without changing anything, like `minLength: 0`, `additionalProperties: true`, or `{}` in `allOf` or `then` |
| [`unevaluated-without-effect`](unevaluated-without-effect.md) | `unevaluatedProperties` or `unevaluatedItems` when other keywords evaluate every property or item, like `additionalProperties: false`. It has no effect. |
| [`unknown-keyword`](unknown-keyword.md) | A property of a schema that isn't a keyword in its dialect, like a misspelled keyword or one from another dialect. The message suggests a keyword when one is close. The `ignore` option lists names not to report. |

### Types and values

| Rule | Reports |
| --- | --- |
| [`content-schema-without-media-type`](content-schema-without-media-type.md) | `contentSchema` without `contentMediaType` to say what kind of content the string has. It has no effect. |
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
| [`redundant-limit`](redundant-limit.md) | A limit that has no effect, because another is tighter, like `maximum` with a lower `exclusiveMaximum`, or with a lower `maximum` in the schema `$ref` refers to |
| [`single-value-range`](single-value-range.md) | `minimum` and `maximum` with the same value when `type` only allows numbers. `const` says it more directly, or `enum` in draft-04. |
| [`unsafe-integer-limit`](unsafe-integer-limit.md) | A limit beyond ±2⁵³ - 1 when `type` only allows integers. Implementations that use doubles might compare it inexactly. |

### Objects

| Rule | Reports |
| --- | --- |
| [`dependency-on-required-property`](dependency-on-required-property.md) | A dependency in `dependentRequired`, `dependentSchemas`, or `dependencies` on a property that's already required, so it always applies. Also an `if` that only requires required properties. |
| [`impossible-property`](impossible-property.md) | A property no valid object can have, because an object with it needs more properties than `maxProperties` allows. For example, a property that a `dependentRequired` depends on. |
| [`min-properties-covered-by-required`](min-properties-covered-by-required.md) | `minProperties` that's no more than the number of properties already required. It has no effect. |
| [`property-names-type`](property-names-type.md) | `type` in a `propertyNames` schema. Property names are always strings, so it either has no effect or rejects every property name. |
| [`required-dependent-property`](required-dependent-property.md) | A property that a dependency in `dependentRequired` or `dependencies` requires but that's already required. Requiring it there has no effect. |
| [`required-property-not-allowed`](required-property-not-allowed.md) | A required property that `properties`, `patternProperties`, `additionalProperties`, or `unevaluatedProperties` doesn't allow. No object is valid, or none matches the schema in `anyOf` or `oneOf` it's in. |
| [`required-property-not-defined`](required-property-not-defined.md) | A property in `required` that isn't defined in `properties` or `patternProperties` by any schema that applies to the same object. That includes schemas combined with it by `allOf`, `anyOf`, `$ref`, and so on. |

### Arrays

| Rule | Reports |
| --- | --- |
| [`additional-items-without-items-array`](additional-items-without-items-array.md) | `additionalItems` without an `items` that's an array of schemas (draft-04 through 2019-09) |
| [`min-contains-zero-without-max-contains`](min-contains-zero-without-max-contains.md) | `minContains: 0` next to `contains` without `maxContains`. `contains` never fails. |
| [`min-max-contains-without-contains`](min-max-contains-without-contains.md) | `minContains` or `maxContains` without `contains` |

### Combining schemas

| Rule | Reports |
| --- | --- |
| [`contradictory-not`](contradictory-not.md) | `not` that rejects everything the other keywords allow, like `not: { "required": ["id"] }` next to a `$ref` to a schema that requires `id`. Nothing is valid, or nothing matches the schema in `anyOf` or `oneOf` it contradicts. |
| [`covered-one-of-schemas`](covered-one-of-schemas.md) | A schema in `oneOf` that allows nothing another one doesn't. A value it matches always fails. |
| [`duplicate-all-of-any-of-schemas`](duplicate-all-of-any-of-schemas.md) | A schema in `allOf` or `anyOf` that's the same as one before it. It has no effect. |
| [`duplicate-one-of-schemas`](duplicate-one-of-schemas.md) | A schema in `oneOf` that's the same as one before it. A value it matches always fails. |
| [`exclusive-one-of-schemas`](exclusive-one-of-schemas.md) | A `oneOf` whose schemas can't match the same value. `anyOf` means the same. |
| [`mergeable-schemas`](mergeable-schemas.md) | A schema in `allOf`, or alone in `anyOf` or `oneOf`, whose keywords can be moved into its parent without changing what's valid |
| [`redundant-all-of-any-of-schemas`](redundant-all-of-any-of-schemas.md) | A schema in `anyOf` that allows nothing another one doesn't, or in `allOf` that allows everything another one does. It has no effect. |

### Conditions

| Rule | Reports |
| --- | --- |
| [`false-then-else`](false-then-else.md) | `then` or `else` that allows nothing when `not` or the `if` schema would say the same thing. Also `then` and `else` that both allow nothing, so nothing is valid. |
| [`if-without-then-else`](if-without-then-else.md) | `if` without `then` or `else` |
| [`then-else-without-if`](then-else-without-if.md) | `then` or `else` without `if` |

### References and identifiers

| Rule | Reports |
| --- | --- |
| [`ignored-ref-siblings`](ignored-ref-siblings.md) | A property next to `$ref` in draft-04 through draft-07, where `$ref` replaces the whole schema |
| [`misnamed-definitions`](misnamed-definitions.md) | `definitions` in 2019-09 and later, or `$defs` in draft-04 through draft-07. It isn't a keyword there, so what's in it isn't a schema. |
| [`reference-by-location`](reference-by-location.md) | A `$ref` that finds a schema by its file or by a JSON Pointer into an embedded resource instead of by the schema's `$id` |
| [`reference-without-target`](reference-without-target.md) | A `$ref` that doesn't find a schema, such as a file that doesn't exist or a JSON Pointer that doesn't point to anything. It's an error. |
| [`relative-root-id`](relative-root-id.md) | A relative `$id` on the root schema, like `/user`. The schema's identifier then depends on where it was retrieved from. |
| [`schema-applies-itself`](schema-applies-itself.md) | A schema that applies itself to the same value, like `{ "$ref": "#" }`. It can't be compiled, or validating fails when a value leads to it. It's an error. |

### Dialects

| Rule | Reports |
| --- | --- |
| [`embedded-dialect-change`](embedded-dialect-change.md) | An embedded schema resource whose `$schema` names a different dialect from the 2019-09 schema it's in |
| [`implicit-dialect`](implicit-dialect.md) | A root schema without `$schema` whose dialect came from how it was loaded, like the `defaultDialects` config. Other tools might not know the dialect. |
| [`invalid-dialect-uri`](invalid-dialect-uri.md) | A v1 `$schema` that has a fragment or isn't normalized. v1 doesn't allow either, so it's an error. |
| [`misplaced-dialect`](misplaced-dialect.md) | `$schema` where its dialect doesn't allow it: anywhere but a schema resource's root, or the document's root in draft-04 through draft-07. It's an error. |
| [`misplaced-vocabulary`](misplaced-vocabulary.md) | `$vocabulary` anywhere but a schema resource's root (2019-09 and 2020-12). It's an error. |
| [`non-canonical-dialect-uri`](non-canonical-dialect-uri.md) | A `$schema` that other implementations might not recognize. It has a fragment that isn't empty, isn't normalized, or doesn't match its dialect's official URI, like draft-07 without `#`. |

## Rules for instances

These rules lint an instance against its schema (see
[Linting instances](../README.md#linting-instances)).

| Rule | Reports |
| --- | --- |
| [`deprecated-value`](deprecated-value.md) | A value that a schema the instance passes says is `deprecated` |
| [`invalid-content`](invalid-content.md) | A string that isn't in its `contentEncoding`, like base64, or isn't JSON when its `contentMediaType` says it is |
| [`invalid-format`](invalid-format.md) | A value that isn't in its `format`, where `format` only annotates, like in 2020-12 |
| [`unknown-value`](unknown-value.md) | A property or item that no schema the instance passes describes, like a misspelled property name |

## Options

A rule with options takes them after the severity:

```typescript
import unknownKeyword from "@hyperjump/json-schema/lint/rules/unknown-keyword";

const plugins = [[unknownKeyword, ["warn", { ignore: ["markdownDescription"] }]]];
```
