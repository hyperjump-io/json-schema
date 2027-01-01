# Validating JSON files

`jsonSchemaValidate` validates a JSON file against a compiled schema. You
compile the schema yourself, so you decide where schemas come from. This
example uses the `config` and the `registry` from
[Getting started](../getting-started.md#create-a-config).

For this `alice.json`:

```json
{ "name": "Alice", "age": -1, }
```

```typescript
import { readFile } from "node:fs/promises";
import { unified } from "unified";
import { VFile } from "vfile";
import { reporter } from "vfile-reporter";
import { rejsonParse, rejsonStringify } from "@hyperjump/browser";
import { compile, jsonSchemaValidate } from "@hyperjump/json-schema";

const personUri = "https://example.com/person";
const compiled = await compile(config, personUri, { registry });

const file = await unified()
  .use(rejsonParse, { accept: "recovered" })
  .use(jsonSchemaValidate, { compiled })
  .use(rejsonStringify)
  .process(new VFile({
    path: "alice.json",
    value: await readFile("alice.json", "utf8")
  }));

console.log(reporter(file));
```

```text
alice.json
1:27-1:29 error   Fails the constraint at 'https://example.com/person#/properties/age/minimum' https://json-schema.org/keyword/minimum json-schema
1:29-1:30 warning Trailing commas are not allowed                                              trailing-comma                          json

2 messages (✖ 1 error, ⚠ 1 warning)
```

Validation errors are added as errors with `fatal: true`. Each one has the
position of the value that failed, a generic message, the keyword's URI as
`ruleId`, and `json-schema` as `source`. The tree isn't changed, unless it's
[annotated](#linting-instances).

Syntax errors come from the parser. With `accept: "recovered"`, the file is
still validated if the parser can recover from them, as it does from the
trailing comma here. If it can't recover, such as from a value that isn't
JSON, `process` rejects with the syntax error and nothing is validated.
Without `accept`, any syntax error does that.

## Linting instances

To run [instance lint rules](../linting/README.md#linting-instances), add
them after `jsonSchemaValidate`:

```typescript
import recommended from "@hyperjump/json-schema/lint/recommended";

unified()
  .use(rejsonParse, { accept: "recovered" })
  .use(jsonSchemaValidate, { compiled })
  .use(recommended)
  .use(rejsonStringify);
```

The rules read what validation learned about each value, so
`jsonSchemaValidate` adds what they need to the tree. That makes validation
slower, so it only happens when there are rules that need it. An invalid
file gets its validation errors, and nothing is added to its tree.

If a plugin of your own reads the tree, turn on what it needs:

| Option | Description |
| --- | --- |
| `evaluated` | Adds each value's annotations and which of its properties or items a schema evaluated |
| `formats` | Adds each value's annotations and each `format` that it doesn't match but that validation ignores |
