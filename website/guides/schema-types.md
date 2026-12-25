# Schema types

Each dialect has a type, so a schema in your code is checked as you write
it. A value of the wrong type is a type error anywhere in the schema, and
so is a misspelled keyword in a dialect that doesn't allow unknown
keywords, like v1. The types only check what you write, and nothing
changes at runtime.

```typescript error="9:29-9:38 Type 'string' is not assignable to type 'number'."
import type {
  Draft202012Schema
} from "@hyperjump/json-schema/draft-2020-12";

const person = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "object",
  properties: {
    name: { type: "string", minLength: "1" }
  }
} satisfies Draft202012Schema;
```

```text
Type 'string' is not assignable to type 'number'.
```

Use `satisfies` rather than a type annotation so that `person` keeps its
own type. A schema declared `as const` fits too.

## Schemas you pass to operations

A config knows the schema type of the dialects its JSON Schema media types
were made with, so when you pass a schema as a value to `validate`,
`validator`, `compile`, or `bundle`, it's checked without you naming a
type. A config from `jsonSchemaConfig({ dialects: [draft202012Dialect] })`
checks schemas against `Draft202012Schema`, for example. A URI isn't checked.

```typescript error="9:3-9:12 Type 'string' is not assignable to type 'number'."
import { jsonSchemaConfig, validate } from "@hyperjump/json-schema";
import { draft202012Dialect } from "@hyperjump/json-schema/draft-2020-12";

const config = jsonSchemaConfig({ dialects: [draft202012Dialect] });

await validate(config, {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "string",
  minLength: "1"
}, "Jason");
```

```text
Type 'string' is not assignable to type 'number'.
```

With more than one dialect, the type is the union of their types. A
session has the same type as its config. A config whose media types have
no dialects accepts any schema. To use the type in a function of your own,
use `SchemaTypeOf<typeof config>`.

## The dialects' types

Each dialect's type is in the module that adds it:

| Dialect | Type | Module |
| --- | --- | --- |
| v1 | `V1Schema` | `@hyperjump/json-schema/v1` |
| 2020-12 | `Draft202012Schema` | `@hyperjump/json-schema/draft-2020-12` |
| 2019-09 | `Draft201909Schema` | `@hyperjump/json-schema/draft-2019-09` |
| draft-07 | `Draft07Schema` | `@hyperjump/json-schema/draft-07` |
| draft-06 | `Draft06Schema` | `@hyperjump/json-schema/draft-06` |
| draft-04 | `Draft04Schema` | `@hyperjump/json-schema/draft-04` |

How strict a type is depends on what its dialect says about unknown
keywords:

- **v1** makes an unknown keyword an error. Its type only allows v1's
  keywords and names starting with `x-`. An `x-` property can have any
  value. The type includes `conditional`, `itemPattern`, and
  `requireAllExcept`, which `v1Dialect` has.
- **2020-12 and earlier** allow unknown keywords. Their types allow any
  property, so a misspelled keyword isn't an error. The values of the
  dialect's keywords are still checked.

```typescript error="9:29-9:38 Type 'string' is not assignable to type 'number'."
import type {
  Draft202012Schema
} from "@hyperjump/json-schema/draft-2020-12";

const person = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "object",
  properties: {
    name: { type: "string", minLength: "1" }
  }
} satisfies Draft202012Schema;
```

```text
Type 'string' is not assignable to type 'number'.
```

`$schema` has to be the dialect's URI the way its meta-schema writes it.
For draft-04 through draft-07, that's with a `#` at the end, like
`http://json-schema.org/draft-07/schema#`. For 2019-09, 2020-12, and v1,
it's without one.

## In a registry

A registry's type parameter is the type of schema it takes. Give it the
type of your dialects, and a schema you add to it is checked:

```typescript error="5:41-5:50 Type 'string' is not assignable to type 'number'."
new SchemaRegistry<Draft202012Schema>().with({
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://example.com/person",
  type: "object",
  properties: { name: { type: "string", minLength: "1" } }
});
```

```text
Type 'string' is not assignable to type 'number'.
```

Every schema added to it is checked, whether you pass it to the
constructor, to `with`, or to the registries `with` returns. The type can
be a dialect's type or come from a config:
`new SchemaRegistry<SchemaTypeOf<typeof config>>()`. A registry without
a type accepts any JSON, and the config and every call take a registry of
any type. JSON text isn't checked, because its type is `string`.

For schemas in more than one dialect, give it a union. A schema's
`$schema` decides which type in the union it has to fit, and a schema without
`$schema` only has to fit one of them. If 2020-12 is in the union, a
misspelled keyword will fit.

```typescript
const registry = new SchemaRegistry<V1Schema | Draft202012Schema>()
  .with({
    $schema: "https://json-schema.org/v1",
    type: "string",
    minLenght: 1 // An error: v1 doesn't have minLenght
  })
  .with({
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "string",
    minLenght: 1 // Not an error: 2020-12 allows unknown keywords
  });
```

## Readonly values

Schemas and instances are only read, so they can be readonly. You can add a
schema declared `as const` to a registry, and you can pass an instance
declared `as const` to `validate` and `annotate`.

```typescript
const person = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://example.com/person",
  type: "object",
  properties: { name: { type: "string" } }
} as const satisfies Draft202012Schema;

const registry = new SchemaRegistry<Draft202012Schema>().with(person);

const jason = { name: "Jason" } as const;
await validate(config, "https://example.com/person", jason, { registry }); // true
```

## Custom keywords

A dialect extended with `extendDialect` has types for the keywords it
adds, so a config with that dialect checks schemas that use them.
Subschemas have the same type, which means they can use your keywords
too.

```typescript error="7:43-7:47 Type 'number' is not assignable to type 'boolean | undefined'."
const config = jsonSchemaConfig({
  dialects: [
    extendDialect(draft202012Dialect, { keywords: { even: evenKeyword } })
  ]
});

await validate(config, { type: "integer", even: 2 }, 4);
```

```text
Type 'number' is not assignable to type 'boolean | undefined'.
```

To name the type, pass your keywords to the dialect's type, using the
names they have in the dialect:

```typescript
type MySchema = Draft202012Schema<{ even: typeof evenKeyword }>;

const count = {
  type: "integer",
  even: true,
  not: { even: true, minimum: 10 }
} satisfies MySchema;
```

[Custom keywords](../extending/keywords.md#schemas-that-use-it) shows where
`evenKeyword` comes from and how a keyword's definition sets the type of
its value. Declare a keyword with `satisfies Keyword` before the config so
its type keeps its shape, because a keyword written inside the config can
lose its parameter types.

A dialect of your own has a type too, which `DialectSchema` builds from the
dialect's keywords. A keyword named by a URI allows any value. See
[Custom dialects](../extending/dialects.md#its-schema-type).

## What isn't checked

- **What a keyword checks itself.** A negative `minLength`, a `pattern`
  that isn't a regular expression, and a duplicate in `type` all fit the
  type. They're still reported when the schema is used.
- **Formats.** `format` can be any string, because whether it validates is
  a matter of configuration.
- **Embedded schemas in other dialects.** The type treats the whole schema
  as one dialect. An embedded schema with a different `$schema` doesn't fit
  the type.
- **Ignored siblings of `$ref`.** In draft-04 through draft-07, `$ref`
  causes its siblings to be ignored, but the type still checks them.
- **Dialects from a meta-schema.** A dialect defined by a meta-schema's
  `$vocabulary` doesn't have a type unless you write one with `SchemaOf`.
