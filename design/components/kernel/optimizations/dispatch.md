# `dispatch.js`

`any` and `one` evaluate only what can pass the instance, by its type or
by a tag, with plugins too, which get the errors of what's evaluated
([Optimizer](../../../specs/kernel/optimizer.md)). It takes about 4 ms on
`package.json`.

- **By type.** An `any` of schemas that only have a `type` is a `typeIs`
  of their types. An `any` (in `fast`) or `one` whose expressions can't
  pass the same type (662 of `package.json`'s 697 `oneOf`s) is a
  `typeSwitch`
  ([Unions of constants](../../../benchmarks/kernel-in-src/unions-of-constants.md)).
  Anything other than `typeIs`, `equals`, and `oneOfValues`, or a
  schema that applies itself, counts as every type, so a schema is only
  left out if it can't pass.
- **By tag**, among the expressions that can pass an object: by the
  value of a property (a discriminator, like tree-sitter's
  `"type": { "const": "SEQ" }`, GeoJSON, or CQL2), or by which property
  an object has, where they're closed and require different properties
  (serde's Rust enums, like apollo-router's `{ "eq": … }`). The tag that
  leaves the fewest expressions in its largest case is the `object`
  branch of a `typeSwitch`.
  - A value is a `propertySwitch`: each value's expressions, dispatched
    again, then for other values, without the property, and for a value
    that couldn't be parsed, the expression as it was, so its result and
    errors don't change. Rejected: letting an unparsed value pass. It hid
    errors that don't depend on the tag, and could make an enclosing
    `oneOf` or `not` fail.
  - Which property an object has is a `keySwitch`: for each property
    some expressions don't allow, the ones that do, then the ones that
    don't require any of them. A property that couldn't be parsed passes
    the `eachProperty` that doesn't allow it, so an object with only
    those gets the expression as it was.
  - A schema that doesn't constrain the tag is in every case.
  - When no tag leaves fewer than all of them in every case, a tag by
    value none of them requires is used where an object has it
    (ansible-lint's 45 platforms, each with a `const` `name`), and the
    union as it was where it doesn't. That costs one more lookup
    ([Tags none of them require](../../../benchmarks/kernel-in-src/tags-none-require.md)).
  - In SchemaStore, about 790 unions in about 230 schemas can be
    dispatched by tag and not by type.
- **By value, only in `fast`.** An `any` or `one` of expressions that
  only pass some scalars (`const`s and `enum`s, maybe with a `type`, and
  `null` and `boolean`) is a `oneOfValues`, for `one` the values only
  one of them passes. With plugins, the error would be the `anyOf`'s
  instead of each constant's, so it's kept.
- **Nullable switches, only in `fast`.** An `any` of one `typeSwitch`
  (maybe through schemas whose only group with an effect is one) and
  type-only expressions is a `typeSwitch` where those types `pass`,
  unless anything reads marks or the dynamic scope.
