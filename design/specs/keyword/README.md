# Keywords (`src/keyword.d.ts`)

Keywords are plain, stateless objects, so one definition is shared by
every config and dialect. A hook gets what it needs as values in its
context (see [Dependencies](#dependencies)).

```ts
type Keyword = {
  uri: string;
  shape: Shape;
  siblings?: Record<string, string>;   // local name to keyword URI
  check?: (valueNode, context) => void;
  resolve?: (valueNode, context) => void;
  lower?: (value: LowerInput, siblings: Record<string, LowerInput | undefined>, context: LowerContext) => Expression;
  evaluate?: <I>(value: Json, context: EvaluateContext<I>) => (instance: I) => boolean;  // for `predicate` and `opaque` only
};

type Shape = "schema" | "unappliedSchema" | "reference" | "data" | { array: Shape } | { map: Shape } | Shape[];
```

- `uri` identifies the keyword whatever its name in a dialect.
- [`shape`](shape.md) says where the value has schemas and references. It's
  a type parameter of `Keyword`, so a literal shape and `lower`'s value type
  give the value's type in a schema (see
  [Schema types](../../components/schema-types.md)).
- [`siblings`](siblings.md) declares the sibling keywords it reads.
- [`check`](check.md) reports what the shape can't say about the value.
- [`resolve`](resolve.md) identifies schemas and defines dialects.
- [`lower`](lower.md) says what the keyword means, as a kernel expression,
  and [`evaluate`](lower.md#escape-hatches) is for the escape hatches.
- [`$schema` and unknown keywords](schema-and-unknown.md) are part of every
  dialect.

Draft-specific identifier rules live in keyword definitions, not the core.

Because `lower` says what a keyword means, optimization passes, lint, and
output formats don't need tables of keyword URIs.

## Dependencies

Each hook's context has only what it needs: `check` the dialect, declared
siblings, and `message`; `resolve` the vocabularies and dialect URI;
`lower` the dialect and keyword name; `evaluate` the instance operations.
Config comes through the dialect, like `format` looking up its format in
`dialect.formats` and putting it in the operation it returns.

Rejected: classes with constructor injection, like browser's plugins.
Keywords would be instances per config, so one definition couldn't be
shared, and something would have to build and keep them. Browser's plugins
hold behavior (retrieval); keywords hold none.
