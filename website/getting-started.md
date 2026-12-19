# Getting started

This tutorial takes you from installing the library to validating data.
Along the way you'll find out what's wrong with invalid data, load schemas
from files, and lint them. Each step builds on the one before it.

## Install

```bash
npm install @hyperjump/json-schema
```

You'll need Node.js 24 or later. The package is an ES module and comes
with its own TypeScript types, so there's nothing else to install.

It works in browsers too, as long as your bundler understands the
`imports` field of `package.json`, as Vite, webpack, esbuild, and Rollup
do. It supports Chrome and Edge 126, Firefox 131, Safari 18.4, and later
versions. Older browsers throw an error when they import it.

npm also installs
[`@hyperjump/browser`](https://github.com/hyperjump-io/browser/blob/main/website/README.md)
for you. It's a peer dependency, which means your code and this library
share one copy of it, and some of the guides import from it.

## Create a config

The config holds everything your schemas need: the dialects it supports
and how schemas are retrieved. A dialect is a version of JSON Schema. Most
applications create one config and use it everywhere.

You make one with `jsonSchemaConfig`. It starts without any dialects, so
give it the ones your schemas use. This tutorial uses JSON Schema
2020-12. [Dialects](guides/dialects.md) lists the others.

```typescript
import { jsonSchemaConfig } from "@hyperjump/json-schema";
import { draft202012Dialect } from "@hyperjump/json-schema/draft-2020-12";

const config = jsonSchemaConfig({ dialects: [draft202012Dialect] });
```

## Add a schema

Schemas are identified by URI. A `SchemaRegistry` holds the schemas you
give it directly and stores them by their `$id`. Instead of changing the
registry, `with` returns a new one that includes the schema. You'll pass
the registry to each call that needs its schemas.

```typescript
import { SchemaRegistry } from "@hyperjump/json-schema";
import type { Draft202012Schema } from "@hyperjump/json-schema/draft-2020-12";

const registry = new SchemaRegistry<Draft202012Schema>().with({
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://example.com/person",
  title: "Person",
  type: "object",
  properties: {
    name: { type: "string" },
    age: { type: "integer", minimum: 0 }
  },
  required: ["name"]
});
```

`$schema` says which dialect the schema is written in. A schema without
one needs its dialect from somewhere else, like the registry's
`dialectUri` option. See
[Schemas without `$schema`](guides/dialects.md#schemas-without-schema).

Because the registry's type is `Draft202012Schema`, it only accepts
2020-12 schemas, which means TypeScript checks the schema as you write it.
A keyword with the wrong type of value is a type error:

```typescript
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

[Schema types](guides/schema-types.md) lists each dialect's type and shows
how to check schemas that aren't in a registry.

## Validate

`validator` finds the schema in the registry you give it and compiles it
once. What you get back is a function you can call on as many values as
you like.

```typescript
import { validator } from "@hyperjump/json-schema";

const isPerson = await validator(config, "https://example.com/person", { registry });

isPerson({ name: "Jason", age: 42 }); // true
isPerson({ age: -1 }); // false
```

Compiling finds the schema and everything it references, checks that
they're valid schemas, and prepares them for validation. It only happens
once, so each call to the function just validates.

For a one-off check, `validate` compiles and validates in one call. You
can pass it the schema as a value instead of a URI. Because it compiles
every time, use `validator` for anything you validate more than once.

```typescript
import { validate } from "@hyperjump/json-schema";

await validate(config, { $schema: "https://json-schema.org/draft/2020-12/schema", type: "string" }, 42); // false
```

## Find out what's wrong

By default, a validator only says whether a value is valid. To get a
list of errors, ask for the `BASIC` output format.

```typescript
import { BASIC } from "@hyperjump/json-schema";

const checkPerson = await validator(config, "https://example.com/person", { registry, output: BASIC });
const result = checkPerson({ age: -1 });

result.valid; // false
result.errors.length; // 2
```

The output format decides what validation returns and what type it has, so
with `BASIC`, `result` is a `BasicOutput`.

Each error says where in the value the problem is and which keyword
failed. `instanceLocation` is a JSON Pointer to the value, and
`absoluteKeywordLocation` is the keyword:

| Instance location | Absolute keyword location |
| --- | --- |
| /age | `https://example.com/person#/properties/age/minimum` |
| (empty, the whole object) | `https://example.com/person#/required` |

`/age` is less than the `minimum`. The object as a whole is missing a
`required` property.

Errors are data, not sentences. To turn one into a generic message, use
`outputErrorMessage`:

```typescript
import { outputErrorMessage } from "@hyperjump/json-schema";

for (const error of result.errors) {
  console.log(outputErrorMessage(error));
}
```

```text
'/age' fails the constraint at 'https://example.com/person#/properties/age/minimum'
The instance fails the constraint at 'https://example.com/person#/required'
```

[Output and errors](guides/output.md) covers the other output format and
everything an error contains.

## Validate JSON text

When the data is JSON text, like a file or a request body, pass
`input: "json"` instead of parsing it yourself. Each error then has a
`place`, the line and column of the value that failed. Syntax errors are
reported too, but the rest of the text is still validated, so you see every
problem at once.

To print errors the way unified tools do, add them to a
[`VFile`](https://github.com/vfile/vfile) and use
[`vfile-reporter`](https://github.com/vfile/vfile-reporter), which you can
install with `npm install vfile vfile-reporter`. A failed constraint
becomes an error, and a syntax error the parser recovered from becomes a
warning.

```typescript
import { VFile } from "vfile";
import { reporter } from "vfile-reporter";

const file = new VFile({
  path: "person.json",
  value: `{ "name": "Jason", "age": -1, }`
});
const checkText = await validator(config, "https://example.com/person", { registry, input: "json", output: BASIC });
const result = checkText(String(file));

for (const error of result.errors) {
  const message = file.message(outputErrorMessage(error), {
    place: error.place,
    ruleId: error.ruleId,
    source: error.source
  });
  message.fatal = error.source === "json-schema";
}

console.log(reporter(file));
```

```text
person.json
1:27-1:29 error   Fails the constraint at 'https://example.com/person#/properties/age/minimum' https://json-schema.org/keyword/minimum json-schema
1:29-1:30 warning Trailing commas are not allowed                                              trailing-comma                          json

2 messages (✖ 1 error, ⚠ 1 warning)
```

[Reporting errors](unified/reporting-errors.md) has more on turning errors
into messages.

## Load schemas from files

Real schemas usually live in files and reference each other. When you
compile a schema by its `file:` URL, its references resolve relative to
it. A file counts as a schema if its `$schema` is a dialect or its name
ends with `.schema.json`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "address": { "$ref": "./address.schema.json" }
  },
  "required": ["name"]
}
```

```typescript
import { pathToFileURL } from "node:url";

const uri = pathToFileURL("./schemas/person.schema.json").href;
const isPerson = await validator(config, uri);
```

By default, only files in the working directory can be retrieved, so a
schema can't reference a file elsewhere on the machine or a URL on your
network. [Loading schemas](guides/loading-schemas.md) covers registries,
files, and HTTP. [Controlling retrieval](guides/retrieval.md) covers what
can be retrieved.

## Lint the schema

A schema can be valid and still not do what its author meant. Lint rules
find those mistakes. `lint` runs the recommended rules on a schema
document and returns what they find as `SchemaMessage`s.

```typescript
import { lint } from "@hyperjump/json-schema";

const users = new SchemaRegistry().with(`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://example.com/user",
  "type": "object",
  "properties": { "name": { "type": "string" } },
  "required": ["nmae"]
}`);

const results = await lint(config, "https://example.com/user", { registry: users });

for (const result of results) {
  console.log(result.message);
  console.log(result.url);
}
```

```text
'nmae' isn't defined by 'properties' or 'patternProperties', so it can have any value
https://hyperjump.io/json-schema/linting/rules/required-property-not-defined/
```

Every message links to its rule's page, which explains the problem and how
to fix it.

## Next steps

- [Dialects](guides/dialects.md) if your schemas use draft-07 or another
  version
- [Validating](guides/validating.md) for the other ways to validate,
  including how to get annotations
- [Invalid schemas](guides/invalid-schemas.md) for handling a schema with
  mistakes
- [Linting schemas](linting/README.md) for choosing rules and turning them
  off where you need to
