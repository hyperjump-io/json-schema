# Keywords (`src/keyword.d.ts`)

Keywords are plain, stateless objects, so one definition is shared by
every config and dialect. A hook gets what it needs as values in its
context (see [Dependencies](#dependencies)).

- [`shape`](shape.md) (see also
  [Schema types](../../components/schema-types.md))
- [`siblings`](siblings.md)
- [`check`](#check)
- [`resolve`](#resolve)
- [`lower`](lower.md), and [`evaluate`](lower.md#escape-hatches)
- [`$schema` and unknown keywords](schema-and-unknown.md), which are part
  of every dialect

Draft-specific identifier rules live in keyword definitions, not the core.

## `check`

An optional hook that reports what the shape can't say about the value,
like a negative `minLength` or an empty `allOf` (see
[Schema validation](../../components/schema-validation.md)). Without it,
any value that fits the shape is allowed.

The dialect in its context is for what it decides about the value, like whether `format` names a
supported format when formats are validated.

## `resolve`

An optional hook for keywords that identify schemas (`$id`, `$anchor`,
`$dynamicAnchor`, legacy `id`/`$id`/`$ref`, `$recursiveAnchor`) or define
dialects (`$vocabulary`).

- `setReference` discards the rest of the schema, messages included.
- `setBaseUri` and `setReference` take the reference as written. The
  resolver resolves it against the schema's base and reports it if it
  isn't valid, so a hook doesn't need the base URI (see
  [Identifiers](../../components/identifiers.md)).

## Dependencies

Each hook's context has only what it needs. Config comes through the dialect, like `format` looking up its format in
`dialect.formats` and putting it in the operation it returns.

Rejected: classes with constructor injection, like browser's plugins.
Keywords would be instances per config, so one definition couldn't be
shared, and something would have to build and keep them. Browser's plugins
hold behavior (retrieval); keywords hold none.
