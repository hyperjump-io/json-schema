# `check`

An optional hook that reports what the shape can't say about the value,
like a negative `minLength` or an empty `allOf` (see
[Schema validation](../../components/schema-validation.md)). Without it,
any value that fits the shape is allowed.

Its context has the siblings, the dialect, and `message`. The dialect is
for what it decides about the value, like whether `format` names a
supported format when formats are validated.
