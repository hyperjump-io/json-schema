# Keywords (`src/keyword.d.ts`)

A hook gets what it needs as values in its
context (see [Dependencies](#dependencies)).

- [`shape`](shape.md) (see also
  [Schema types](../../components/schema-types.md))
- [`siblings`](siblings.md)
- [`check`](#check)
- [`lower`](lower.md), and [`evaluate`](lower.md#escape-hatches)
- [`$schema` and unknown keywords](schema-and-unknown.md), which are part
  of every dialect

Draft-specific identifier rules live in keyword definitions, not the core.
`resolve`'s `setBaseUri` and `setReference` take the reference as
written, so a hook doesn't need the base URI (see
[Identifiers](../../components/identifiers.md)).

## `check`

The dialect in its context is for what it decides about the value, like whether `format` names a
supported format when formats are validated.

## Dependencies

Each hook's context has only what it needs. Config comes through the dialect, like `format` looking up its format in
`dialect.formats` and putting it in the operation it returns.

Rejected: classes with constructor injection, like browser's plugins.
Keywords would be instances per config, so one definition couldn't be
shared, and something would have to build and keep them. Browser's plugins
hold behavior (retrieval); keywords hold none.
