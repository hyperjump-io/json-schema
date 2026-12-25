# Custom keywords

A keyword is a plain object with a URI. To use it, give it a name in a
dialect with `extendDialect`, which returns a new dialect, and give that
dialect to `jsonSchemaConfig` in place of the original.

```typescript
import { extendDialect, jsonSchemaConfig } from "@hyperjump/json-schema";
import type { Keyword } from "@hyperjump/json-schema";
import { draft202012Dialect } from "@hyperjump/json-schema/draft-2020-12";

const evenKeyword = {
  uri: "https://example.com/keyword/even",
  shape: "data",
  check(valueNode, { message }) {
    if (valueNode.jsonType !== "boolean") {
      message("Expected a boolean");
    }
  },
  lower: (even) => even ? { op: "multipleOf", divisor: 2 } : { op: "pass" }
} satisfies Keyword<boolean>;

const config = jsonSchemaConfig({
  dialects: [extendDialect(draft202012Dialect, { keywords: { even: evenKeyword } })]
});
```

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "integer",
  "even": true
}
```

`Keyword<boolean>` says `lower` gets a boolean, so its parameters are typed
without annotations. Declare a keyword with `satisfies` instead of a type
annotation, so it keeps its `shape` as written and its type says what its
value is in a schema. See [Schemas that use it](#schemas-that-use-it).

To replace a keyword a dialect has, put a definition with the same URI in
the `keywords` option of `jsonSchemaConfig`. It's used in every dialect
that has the keyword.

```typescript
const config = jsonSchemaConfig({
  dialects: [draft202012Dialect],
  keywords: [myTypeKeyword]
});
```

## The parts of a keyword

| Property | What it's for |
| --- | --- |
| `uri` | Identifies the keyword in every dialect |
| `shape` | Where the keyword's value has schemas in it |
| `check` | Reports problems with the value, like `even: "yes"` |
| `lower` | What the keyword means as a kernel expression |
| `siblings` | Other keywords in the same schema that it reads |
| `evaluate` | Evaluates values itself when the kernel can't express it |

### `shape`

The shape says which parts of the value are schemas. Those parts get
resolved and compiled, and because the shape declares them, tools that
walk schemas, like lint rules and bundling, can find them without knowing
your keyword. The shape also sets the type of the keyword's value in a
schema.

| Shape | The value is | Its type in a schema |
| --- | --- | --- |
| `"data"` | Plain JSON, like `minimum`'s number | What `lower` gets, readonly |
| `"schema"` | A schema, like `not`'s | A schema |
| `"unappliedSchema"` | A schema the keyword doesn't apply, like `contentSchema`'s. It's resolved but not compiled. | A schema |
| `"reference"` | A URI reference, like `$ref`'s | `string` |
| `{ array: shape }` | An array of that shape, like `allOf`'s array of schemas | An array of the shape's type |
| `{ map: shape }` | An object whose values are that shape, like `properties` | An object of the shape's type |
| `[shape, shape]` | Any of the shapes. For example, `items` in draft-07 is a schema or an array of schemas. | Any of the shapes' types |

A schema in the value has the same type as the schema it's in, so it can
use the dialect's other keywords, including yours. A `"data"` keyword whose
`lower` doesn't give its value a type can have any JSON.

A value that doesn't fit the shape is a problem with the schema, reported
before `check` is called.

### `check`

`check` reports problems the shape doesn't describe, like a negative
`minLength`. It's called while the schema is resolved, with the value as a
JSON AST node and the schema's `dialect`. When you call `message` to
report a problem, the schema can't be compiled. Without `check`, any value
that fits the shape is allowed.

### `lower`

`lower` says what the keyword means as a kernel expression. It gets the
value parsed according to its shape, with any schema in it already
compiled to `{ op: "apply", schema: handle }`, an expression you can use
as is. A keyword that has no effect, like `even: false`, lowers to
`{ op: "pass" }`.

This keyword applies a schema only to strings:

```typescript
const ifStringKeyword = {
  uri: "https://example.com/keyword/ifString",
  shape: "schema",
  lower: (schema) => ({
    op: "typeSwitch",
    cases: { string: schema },
    otherwise: { op: "pass" }
  })
} satisfies Keyword;
```

The kernel has these operations:

| For | Operations |
| --- | --- |
| Always | `pass`, `fail` |
| Types | `typeIs` |
| Values | `equals`, `oneOfValues` |
| Numbers | `range`, `multipleOf` |
| Strings | `stringLength`, `matches`, `format` |
| Arrays | `itemCount`, `item`, `eachItem`, `contains`, `uniqueItems`, `itemSequence` |
| Objects | `propertyCount`, `hasProperty`, `property`, `eachProperty`, `eachPropertyName`, `propertyEquals` |
| Combining expressions | `all`, `any`, `one`, `not`, `cases`, `typeSwitch` |
| Schemas | `apply`, `dynamicApply` |
| Annotations | `annotate` |

A schema in a keyword's value is already an `apply` when `lower` gets it,
so a keyword rarely writes one itself. The optimizer also makes `inline`,
`keySwitch`, and `propertySwitch`, which a keyword doesn't need but a
plugin can see.

What each one means is in the
[kernel's operations](https://github.com/hyperjump-io/json-schema/blob/main/design/specs/kernel/operations/README.md).
Their types are the `Expression` type in
[`src/kernel/kernel.d.ts`](../../src/kernel/kernel.d.ts).
The built-in keywords in
[`src/keywords/`](../../src/keywords/)
have examples of most.

To read expressions, for example in a lint rule, use these exports of
`@hyperjump/json-schema`:

- `subexpressions`: the expressions directly in an expression
- `mapSubexpressions`: an expression with each of those mapped
- `hasOp`: whether an expression is or has an operation
- `readsMarks`: whether an expression reads what other keywords evaluated,
  like `unevaluatedProperties` does

### `siblings`

Some keywords depend on another keyword in the same schema, the way
`additionalProperties` depends on `properties`. Such a keyword declares the
other one in `siblings` under a name of its choosing. `lower` and `check`
then get the sibling's value by that name, parsed according to its shape,
or `undefined` if the sibling isn't there. A map of schemas, like
`properties`, comes as its pairs in order. `Keyword`'s third type parameter
gives the siblings' types.

```typescript
import type { Expression, Keyword } from "@hyperjump/json-schema";

const otherPropertiesKeyword = {
  uri: "https://example.com/keyword/otherProperties",
  shape: "schema",
  siblings: { properties: "https://json-schema.org/keyword/properties" },
  lower: (schema, { properties = [] }) => ({
    op: "eachProperty",
    select: {
      except: { names: properties.map(([name]) => name), patterns: [] }
    },
    of: schema
  })
} satisfies Keyword<Expression, "schema", {
  properties?: [string, Expression][];
}>;
```

Declaring siblings also tells lint rules that move keywords between
schemas, like
[`mergeable-schemas`](../linting/rules/mergeable-schemas.md), what can't
be separated.

## When the kernel can't say it

If a keyword checks something the kernel has no operation for, it lowers to
a `predicate` and evaluates values itself in `evaluate`. A predicate only
applies to the `types` it lists, so values of other types pass.

```typescript
const isPrime = (n: number) => {
  if (n < 2) {
    return false;
  }
  for (let i = 2; i * i <= n; i++) {
    if (n % i === 0) {
      return false;
    }
  }
  return true;
};

const primeKeyword = {
  uri: "https://example.com/keyword/prime",
  shape: "data",
  lower: (prime) => prime
    ? {
      op: "predicate",
      keyword: "https://example.com/keyword/prime",
      value: true,
      types: ["integer"]
    }
    : { op: "pass" },
  evaluate: (_value, { instance }) => (node) => {
    const value = instance.value(node);
    return typeof value === "number" && isPrime(value);
  }
} satisfies Keyword<boolean>;
```

`evaluate` is called once with the predicate's `value`, and it returns the
function that evaluates each instance. Read the instance with
`context.instance`. It can be a JavaScript value or an AST node, depending
on how it's validated. For a JavaScript value, `instance.value` returns the
instance itself, not a copy, which is why its type is readonly: a
`ReadonlyJson`. Check its type before using it, even for a predicate that
only applies to integers.

If a keyword applies schemas in a way the kernel can't express, it lowers
to an `opaque` operation instead, which gets evaluators for its schemas.
Prefer the kernel's operations wherever you can, because tools can see
inside them but not inside a predicate or an opaque operation.

## Schemas that use it

When you pass schemas to operations as values, a config with your dialect
checks them using your keyword's type. See
[Schema types](../guides/schema-types.md#custom-keywords). To name the
type, pass your keywords to the dialect's type, using the names they have
in the dialect:

```typescript error="5:35-5:39 Type 'number' is not assignable to type 'boolean | undefined'."
import type { Draft202012Schema } from "@hyperjump/json-schema/draft-2020-12";

type MySchema = Draft202012Schema<{ even: typeof evenKeyword }>;

const schema = { type: "integer", even: 2 } satisfies MySchema;
```

```text
Type 'number' is not assignable to type 'boolean | undefined'.
```

A keyword declared with a type annotation, like
`const evenKeyword: Keyword`, loses its shape, so it can then have any
value at all.
