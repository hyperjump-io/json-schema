# Validating

`validator` compiles a schema once and returns a function that can validate
as many values as you like. The function doesn't change and doesn't
retrieve anything, so it's safe to share and reuse.

```typescript
import { validator } from "@hyperjump/json-schema";

const isPerson = await validator(config, "https://example.com/person");

isPerson({ name: "Jason" }); // true
```

| Function | Does |
| --- | --- |
| `validator(config, schema, options)` | Compiles and returns a function that validates |
| `annotator(config, schema, options)` | Compiles and returns a function that also collects [annotations](annotations.md) |
| `validate(config, schema, value, options)` | Compiles and validates once |
| `annotate(config, schema, value, options)` | Compiles and annotates once |

`validate` and `annotate` compile the schema every time. Use them for
one-off checks, not in a loop.

## The schema

A schema can be its URI, like `"https://example.com/person"` or a `file:`
URL. It can also be the schema itself.

```typescript
await validate(config, {
  $schema: "https://json-schema.org/v1",
  type: "string"
}, "Jason"); // true
```

A schema given as a value is only used for that call. It's identified by
its `$id`. If it doesn't have one, it gets a new `urn:uuid:` URI. That URI
is what its errors' `absoluteKeywordLocation` uses, and relative references
in the schema are resolved against it.

It can reference schemas in a [registry](loading-schemas.md#registries),
but its `$id` can't be one that a registry also has, even if the schemas
are identical. A boolean schema has no `$schema`, so give the call its
dialect with the `dialectUri` option.

Nothing is cached. Calling `validate(config, schema, value)` with the
same schema value compiles it again each time. Call `validator` once
instead.

## What to validate

A validator takes a value in one of three forms. Choose the form with the
`input` option. Pick the one that matches what you have.

| You have | `input` | The instance's type |
| --- | --- | --- |
| A JavaScript value | `"value"` (the default) | `ReadonlyJson` |
| JSON text | `"json"` | `string` |
| A JSON AST node | `"node"` | `JsonNode` |

A JSON string is also a valid value, so a validator can't tell JSON text
from a string. That's why the form is an option. The function a validator
returns accepts the type that matches its `input`.

### A JavaScript value

This is the default. Use it for data you already have as a value, like the
result of `JSON.parse` or an object your code built. It's the fastest.

The value has to be JSON. TypeScript lets some values through that aren't:
an object typed `{ name?: string }` can have `name: undefined`. A property
like that counts as there, so `required` and `minProperties` see it, and
`undefined` isn't any type, so it fails `type`. That's the same however
you validate. It's not what `JSON.stringify` does, which leaves the
property out. Annotating a value with `undefined` in it throws a
`TypeError`. Other values that aren't JSON, like `NaN`, a `Date`, a hole
in an array, or an object with inherited properties, aren't supported, and
what happens with one can depend on the options.

### JSON text

Use this for data that's still JSON text, such as a file or a request body.
Don't parse it first. With the text, every error has the line and column of
the value it's about, so you can point to it. Syntax errors are reported
along with validation errors. The parser recovers from them where it can,
so the rest of the text is still validated.

```typescript
import { BASIC, validator } from "@hyperjump/json-schema";

const checkText = await validator(config, "https://example.com/person", { input: "json", output: BASIC });
const result = checkText(`{ "name": "Jason", "age": -1, }`);
```

`result.errors` has a validation error and a syntax error. They're in the
order they appear in the text:

| Error | Source | Rule ID | Position |
| --- | --- | --- | --- |
| -1 is less than the minimum | `json-schema` | `https://json-schema.org/keyword/minimum` | 1:27-1:29 |
| A trailing comma | `json` | `trailing-comma` | 1:29-1:30 |

The position is the error's `place`. A `place` is a
[unist position](https://github.com/syntax-tree/unist#position). It has the
`line`, `column`, and `offset` of its `start` and `end`:

```typescript
result.errors[0].place?.start; // { line: 1, column: 27, offset: 26 }
```

Any syntax error makes the value invalid. That includes errors the parser
could recover from, like the trailing comma here.

#### A property name that's there more than once

JSON allows `{ "age": 1, "age": -1 }`, and readers disagree about what it
means. The text is validated the way `JSON.parse` reads it: the last
property with the name is the one that counts, and the earlier ones are
ignored. So text is valid exactly when the value `JSON.parse` gives is.

Validating doesn't report the repeated name. Browser's parser does, as a
warning: `fromJson` returns it, and `rejsonParse` adds it to the file. See
[Duplicate property names](https://github.com/hyperjump-io/browser/blob/main/website/parsing.md#duplicate-property-names).

### A JSON AST node

Use this for a parsed JSON AST you already have. It might come from the JSON
parser in `@hyperjump/browser` or from a schema AST. For example, a lint
rule might check a `default` value this way. A document, like the one
`fromJson` or `rejsonParse` makes, is evaluated from its root. Errors have
the node's positions.

```typescript
import { fromJson } from "@hyperjump/browser";

const isPersonNode = await validator(config, "https://example.com/person", { input: "node" });

const { document } = fromJson(`{ "name": "Jason" }`, "https://example.com/jason.json");
isPersonNode(document); // true
```

A property name an object has more than once is its last one here too. The
tree you pass isn't changed. When you annotate one, the earlier properties
with the name aren't annotated. A plugin is given a copy of the object, and
of the objects and arrays it's in, without them.

## Asking why

The `output` option sets the output format. The default, `FLAG`, is just a
boolean. `BASIC` and `DETAILED` return the errors.

```typescript
import { BASIC, validator } from "@hyperjump/json-schema";

const checkPerson = await validator(config, "https://example.com/person", { output: BASIC });
checkPerson({ age: -1 });
// { valid: false, errors: [...] }
```

See [Output and errors](output.md) for what's in an error and how to report
one.

## Keeping a compiled schema

`compile` returns the compiled schema itself, which is a `CompiledSchema`.
`validatorFor` and `annotatorFor` make functions from a compiled schema.
They take the same options as `validator` and `annotator`, so you can use
one compiled schema to validate in different ways. `serialize` and
`restore` keep a compiled schema between runs. See [Caching](caching.md).

```typescript
import { BASIC, compile, validatorFor } from "@hyperjump/json-schema";

const person = await compile(config, "https://example.com/person");
const isPerson = validatorFor(person);
const checkPerson = validatorFor(person, { output: BASIC });
```
