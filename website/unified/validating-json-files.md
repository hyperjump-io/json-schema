# Validating JSON files

`jsonSchemaValidate` validates a JSON file against a compiled schema. You
compile the schema yourself, so you decide where schemas come from.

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

const compiled = await compile(config, "https://example.com/person");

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

Syntax errors come from the parser. When it recovers, the file is
validated as far as it could be parsed. Values it couldn't parse aren't
validated, so their only problem is the syntax error.

Without `accept: "recovered"`, any syntax error stops the file before it's
validated, and `process` rejects with that error.

## Linting instances

With `evaluated: true`, it also annotates the tree with its annotations and
what each schema evaluated. With `formats: true`, it annotates it with the
formats that don't validate that each value isn't in.
[Instance lint rules](../linting/README.md#linting-instances) after it can
then read them. To run all of the rules, use both options.
Only a valid file is annotated. Annotating is slower than validating, so
it's off by default.

```typescript
import recommended from "@hyperjump/json-schema/lint/recommended";

unified()
  .use(rejsonParse, { accept: "recovered" })
  .use(jsonSchemaValidate, { compiled, evaluated: true, formats: true })
  .use(recommended)
  .use(rejsonStringify);
```
