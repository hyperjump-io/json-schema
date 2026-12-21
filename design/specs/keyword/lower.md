# `lower`

`lower` returns what the keyword means, as a
[kernel](../kernel/README.md) expression.

- It isn't called if the value didn't fit its shape.
- The optimizer drops a keyword that lowers to `pass` when nothing can
  see it.
- `format` decides whether it asserts when lowered (see
  [Strings](../kernel/operations/strings.md)). `validateFormats` is applied to every dialect the media types
  have or a session builds from a meta-schema. The format's definition
  is checked to exist with the kernel's other definitions (see
  [Compile and evaluate](../../components/kernel/README.md)).

## Escape hatches

See [Escape hatches](../kernel/operations/escape-hatches.md).

Rejected: placeholders for `opaque`'s schemas in its `value`. Nothing in
the data must be mistaken for a schema.
