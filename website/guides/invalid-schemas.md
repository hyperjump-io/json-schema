# Invalid schemas

Schemas are validated before they're used, so a schema with a mistake,
like a `minLength` of `-1` or a misspelled type name, can't be
compiled. Instead, `compile` throws a `SchemaError` that lists every
problem in the document.

```typescript
import { SchemaError, toVFileMessage } from "@hyperjump/json-schema";

const registry = new SchemaRegistry().with(`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://example.com/bad",
  "minLength": -1,
  "type": "strnig"
}`);

try {
  await compile(config, "https://example.com/bad", { registry });
} catch (error) {
  if (!(error instanceof SchemaError)) {
    throw error;
  }

  for (const message of error.messages) {
    console.log(String(toVFileMessage(message)));
  }
}
```

```text
4:16-4:18: Expected a non-negative integer
5:11-5:19: Expected one of 'null', 'boolean', 'object', 'array', 'number', 'string', 'integer', or an array of them
```

The error's own `message` summarizes them:

```text
The schema at 'https://example.com/bad' is invalid: Expected a non-negative integer (and 1 more problem)
```

`messages` are `SchemaMessage`s, which are plain objects:

| Property | What it is |
| --- | --- |
| `message` | What's wrong, like `"Expected a non-negative integer"` |
| `uri` | The URI of the document with the problem |
| `place` | Where the problem is. Only present if the schema was JSON text. To get it, add schemas as text. See [Loading schemas](loading-schemas.md#json-text-or-a-value). Files and HTTP responses are always text. |
| `ruleId` | What was checked. For a keyword's value, it's the keyword's URI. Otherwise it's an id like `"unknown-keyword"`. |
| `source` | `"json-schema"`, or `"json"` for a syntax error |
| `severity` | `"error"` |

`toVFileMessage` turns one into a
[`VFileMessage`](https://github.com/vfile/vfile-message), which prints
with its position, as shown above.

If a schema references another document that has problems, the error is
about the first document found to have problems.

## Finding problems before compiling

Lint your schemas to see every problem during development instead of when
your application starts. [`lint`](../linting/from-code.md) returns a
schema's problems instead of throwing them.
