# `lower`

`lower` returns what the keyword means, as a
[kernel](../kernel/README.md) expression.

- It's synchronous and reads only its inputs and the context (`dialect`
  and `keywordName`). Rejected: giving it the definitions, when only
  `format` would use them, for `validateFormats` and to check that the
  format's definition exists.
- The kernel retrieves what references in the value and in the read
  siblings refer to before calling `lower`, so `lower` only gets
  references that are there. It isn't called if the value didn't fit its
  shape.
- A keyword without `lower` has no keyword group.
- A keyword with a group but no effect (`uniqueItems: false`, an unknown
  keyword that isn't an annotation) lowers to `pass`, so plugins see it
  pass. The optimizer drops it when nothing can see it.
- `format` decides whether it asserts when lowered (see
  [Strings](../kernel/operations/strings.md)). `validateFormats` is applied to every dialect the media types
  have or a session builds from a meta-schema. The format's definition
  is checked to exist with the kernel's other definitions (see
  [Compile and evaluate](../../components/kernel/README.md)).

## Escape hatches

See [Escape hatches](../kernel/operations/escape-hatches.md).

Rejected: placeholders for `opaque`'s schemas in its `value`. Nothing in
the data must be mistaken for a schema.
