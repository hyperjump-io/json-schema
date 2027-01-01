# Linting in a pipeline

To lint a schema in a unified pipeline, parse it and turn it into a schema
AST with `jsonSchemaResolve`. Then add the lint rules as plugins.

This example uses the `config` from
[Getting started](../getting-started.md#create-a-config). For this
`person.schema.json`, which has a `then` but no `if`:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://example.com/person",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "age": { "type": "integer" }
  },
  "required": ["name"],
  "then": { "required": ["age"] }
}
```

```typescript
import { readFile } from "node:fs/promises";
import { unified } from "unified";
import { VFile } from "vfile";
import { reporter } from "vfile-reporter";
import {
  Hyperjump,
  rejsonParse,
  rejsonStringify
} from "@hyperjump/browser";
import { jsonSchemaResolve } from "@hyperjump/json-schema";
import recommended from "@hyperjump/json-schema/lint/recommended";

const file = await unified()
  .use(rejsonParse, { accept: "recovered" })
  .use(jsonSchemaResolve, { session: new Hyperjump(config) })
  .use(recommended)
  .use(rejsonStringify)
  .process(new VFile({
    path: "person.schema.json",
    value: await readFile("person.schema.json", "utf8")
  }));

console.log(reporter(file));
```

```text
person.schema.json
10:3-10:34 warning 'then' has no effect without 'if' missing-sibling json-schema-lint

⚠ 1 warning
```

## `jsonSchemaResolve`

`jsonSchemaResolve` works out what every part of the schema is, including
the dialect of each schema, which properties are keywords, the embedded
schemas, and the anchors. Lint rules need this to know what they're
looking at.

When a problem makes the schema invalid, like a missing dialect or a
keyword with the wrong type of value, it's added to the file as an error.
Because these problems aren't thrown, you see every problem in the file.

| Option | Description |
| --- | --- |
| `session` | A session from your config. It has the dialects and keywords. Rules use it to find the schemas the document references, so it decides what they can see. See [Controlling retrieval](../guides/retrieval.md). |
| `dialectUri` | The dialect to use if the schema doesn't have `$schema`. Without it, the config's [`defaultDialects`](../guides/dialects.md#schemas-without-schema) can give the file one. If neither does, a schema without `$schema` is an error. |

It's asynchronous because a custom dialect's meta-schema might have to be
retrieved first.

The schema's base URI is its document's URL, which the parser gives it: the
file's path, or `rejsonParse`'s `url` option for text that isn't a file, like
`.use(rejsonParse, { url: "https://example.com/schema.json" })`.

Outside a pipeline, `resolveSchema(tree, options)` does the same, for a
JSON AST from browser's `fromJson`. It takes the same options, with a `uri`
for the base URI, and returns the schema AST and its problems as data
(`{ document, messages }`) instead of adding them to a file. It doesn't use
`defaultDialects`, so give it a `dialectUri` for a schema without `$schema`.

## Rules

Rules are unified plugins. You give a rule its setting the same way you
would anywhere else (see
[Choosing rules](../linting/choosing-rules.md)):

```typescript
import missingSibling from
  "@hyperjump/json-schema/lint/rules/missing-sibling";

unified()
  .use(rejsonParse, { accept: "recovered" })
  .use(jsonSchemaResolve, { session: new Hyperjump(config) })
  .use(recommended)
  .use(missingSibling, ["error"]);
```

Rules run after `jsonSchemaResolve`. They run even if it finds problems, so
you see the problems and what the rules find together.

For linting without a pipeline, see [Linting from code](../linting/from-code.md).
