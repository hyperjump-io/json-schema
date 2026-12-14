# `lower`

`lower(value, siblings, context)` returns what the keyword means, as a
[kernel](../kernel/README.md) expression. [Every keyword](../kernel/every-keyword.md)
lists what each built-in keyword lowers to.

- It's synchronous and reads only its inputs and the context (`dialect`
  and `keywordName`). Rejected: giving it the definitions, when only
  `format` would use them, for `validateFormats` and to check that the
  format's definition exists.
- The kernel retrieves what references in the value and in the read
  siblings refer to before calling `lower`, so `lower` only gets
  references that are there. It isn't called if the value didn't fit its
  shape.
- A keyword without `lower` has no keyword group (`$id`, `$defs`, and
  `then`, `minContains`, and draft-04's `exclusiveMaximum`, which their
  siblings read).
- A keyword with a group but no effect (`uniqueItems: false`, an unknown
  keyword that isn't an annotation) lowers to `pass`, so plugins see it
  pass. The optimizer drops it when nothing can see it.
- `format` decides whether it asserts when lowered, from the dialect's
  `assertFormats`, so a serialized expression means the same wherever it's
  restored. `validateFormats` is applied to every dialect the media types
  have or a session builds from a meta-schema. The format's definition
  is checked to exist with the kernel's other definitions (see
  [Compile and evaluate](../../components/kernel/README.md)).

## Escape hatches

A keyword that can't lower to the kernel's operations uses an escape
hatch: `predicate`, a check, or `opaque`, an applicator (see
[Escape hatches](../kernel/operations/escape-hatches.md)).

- The keyword's `evaluate(value, context)` is called once per such
  operation when an evaluator is built and returns `(instance) =>
  boolean`, so work that depends only on the value is done once. The
  context is discriminated by `op`.
- `opaque` keeps its schemas in their own field, apart from `value`, which
  is only data, so nothing in the data is mistaken for a schema. The
  context has their evaluators, in order. Rejected for that reason:
  placeholders for schemas in `value`.
