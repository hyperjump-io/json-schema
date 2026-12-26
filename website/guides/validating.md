# Validating

`validator` compiles a schema once and returns a function that can validate
as many values as you like. The function doesn't change and doesn't
retrieve anything, so it's safe to share and reuse.

```typescript
import { validator } from "@hyperjump/json-schema";

const personUri = "https://example.com/person";
const isPerson = await validator(config, personUri, { registry });

isPerson({ name: "Jason" }); // true
```

The examples on this page use the `config` and the `registry` with the
person schema from [Getting started](../getting-started.md#create-a-config).

| Function | Description |
| --- | --- |
| `validator(config, schema, options)` | Compiles and returns a function that validates |
| `validate(config, schema, value, options)` | Compiles and validates once |

Because `validate` compiles the schema every time, even when you pass the
same one again, use it for one-off checks, not in a loop.

[Configuration](configuration.md#per-call) lists all the options. If the
schema has a mistake, both functions throw a `SchemaError`. See
[Invalid schemas](invalid-schemas.md).

## The schema

You can name a schema by its URI, or you can pass the schema itself. A URI
can identify a schema in a [registry](loading-schemas.md#registries), which
you pass with the `registry` option, or it can be the URL of a schema to
retrieve, like a [file](loading-schemas.md#files).

To pass the schema itself, use a JavaScript value:

```typescript
import { validate } from "@hyperjump/json-schema";

await validate(config, {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "string"
}, "Jason"); // true
```

A schema you pass as a value is only used for that call. If it doesn't have
a `$schema`, which a boolean schema can't have, give the call its dialect
with the `dialectUri` option.

The schema is identified by its `$id`, or by a new `urn:uuid:` URI if it
doesn't have one. Its errors' `absoluteKeywordLocation` uses that URI.

The schema can reference schemas in a registry. A relative reference like
`"address"` resolves against the `$id`, so a schema without an `$id` can
only use absolute references and references within itself, like
`"#/$defs/name"`. The `$id` can't be one that a registry also has, even if
the schemas are identical.

## What to validate

A validator takes a value in one of three forms. With the `input` option,
you choose the one that matches what you have.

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

The value has to be JSON, but TypeScript lets some values through that
aren't JSON. For example, an object typed `{ name?: string }` can have
`name: undefined`. A property set to `undefined` counts as present, so it
satisfies `required`, but it fails `type`. Other values that aren't JSON,
like `NaN` or a `Date`, aren't supported.

### JSON text

Use this for data that's still JSON text, such as a file or a request
body, and don't parse it first. When you pass the text, every error has
the line and column of the value it's about, so you can point to it.
Syntax errors are reported along with validation errors, and because the
parser recovers from them where it can, the rest of the text is still
validated.

```typescript
import { BASIC, validator } from "@hyperjump/json-schema";

const checkText = await validator(config, personUri, {
  registry,
  input: "json",
  output: BASIC
});
const result = checkText(`{ "name": "Jason", "age": -1, }`);
```

`result.errors` has a validation error and a syntax error. They're in the
order they appear in the text:

| Error | Source | Rule ID | Position |
| --- | --- | --- | --- |
| -1 is less than the minimum | `json-schema` | `https://json-schema.org/keyword/minimum` | 1:27-1:29 |
| A trailing comma | `json` | `trailing-comma` | 1:29-1:30 |

The position is the error's `place`, which is a
[unist position](https://github.com/syntax-tree/unist#position) with the
`line`, `column`, and `offset` of its `start` and `end`:

```typescript
result.errors[0].place?.start; // { line: 1, column: 27, offset: 26 }
```

Any syntax error makes the value invalid, even one the parser could
recover from, like the trailing comma here.

#### A property name that's there more than once

JSON allows `{ "age": 1, "age": -1 }`, and readers disagree about what it
means. The text is validated the way `JSON.parse` reads it: the last
property with the name is the one that counts, and the earlier ones are
ignored. So text is valid exactly when the value `JSON.parse` gives is
valid.

Validating doesn't report the repeated name, but browser's parser does, as
a warning: `fromJson` returns it, and `rejsonParse` adds it to the file. See
[Duplicate property names](https://github.com/hyperjump-io/browser/blob/main/website/parsing.md#duplicate-property-names).

### A JSON AST node

Use this for a parsed JSON AST you already have, whether it comes from the
JSON parser in `@hyperjump/browser` or from a schema AST. A lint rule
might check a `default` value this way, for example. If you pass a
document, like the one `fromJson` or `rejsonParse` makes, it's evaluated
from its root. Errors have the node's positions.

A document's syntax errors don't make it invalid here, because they were
already reported when it was parsed. Check for them before you validate:
`fromJson` returns them as `errors`.

```typescript
import { fromJson } from "@hyperjump/browser";

const isPersonNode = await validator(config, personUri, {
  registry,
  input: "node"
});

const jasonUri = "https://example.com/jason.json";
const { document, errors } = fromJson(`{ "name": "Jason" }`, jasonUri);
if (errors.length === 0) {
  isPersonNode(document); // true
}
```

Here too, when an object has a property name more than once, the last one
counts.

## Getting errors

The `output` option sets the output format. The default, `FLAG`, is just a
boolean. `BASIC` and `DETAILED` return the errors.

```typescript
import { BASIC, validator } from "@hyperjump/json-schema";

const checkPerson = await validator(config, personUri, {
  registry,
  output: BASIC
});
checkPerson({ age: -1 });
// { valid: false, errors: [...] }
```

See [Output and errors](output.md) for what's in an error and how to report
one.

## Keeping a compiled schema

`compile` returns the compiled schema itself, a `CompiledSchema`, and
`validatorFor` makes a function from it. It takes the same `input`,
`output`, and `plugins` options as `validator`, so you can use one compiled
schema to validate in different ways. To keep a compiled schema between
runs, use `serialize` and `restore`. See [Caching](caching.md).

```typescript
import { BASIC, compile, validatorFor } from "@hyperjump/json-schema";

const person = await compile(config, personUri, { registry });
const isPerson = validatorFor(person);
const checkPerson = validatorFor(person, { output: BASIC });
```
