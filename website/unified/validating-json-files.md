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

[Instance lint rules](../linting/README.md#linting-instances) read what
validation learned about each value, so `jsonSchemaValidate` has to add it
to the tree. Two options turn that on:

| Option | Description |
| --- | --- |
| `evaluated` | Adds each value's annotations and which schemas evaluated it |
| `formats` | Adds each `format` that a value doesn't match but that validation ignores |

To run all the rules, use both. They're off by default because they make
validation slower. An invalid file gets its validation errors and nothing
is added to its tree.

```typescript
import recommended from "@hyperjump/json-schema/lint/recommended";

unified()
  .use(rejsonParse, { accept: "recovered" })
  .use(jsonSchemaValidate, { compiled, evaluated: true, formats: true })
  .use(recommended)
  .use(rejsonStringify);
```
