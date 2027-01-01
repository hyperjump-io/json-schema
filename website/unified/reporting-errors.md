# Reporting errors

In a pipeline, [`jsonSchemaValidate`](validating-json-files.md) adds
errors to the file for you. When you call `validate` or `validator`
yourself, you get errors as plain data, and you can still print them with a
unified reporter.

Validate JSON text, so that each error has a `place`, its position in the
text. Then add each error to a [`VFile`](https://github.com/vfile/vfile)
with `file.message`, giving it your message and the error's `place`,
`ruleId`, and `source`. Any unified reporter, such as
[`vfile-reporter`](https://github.com/vfile/vfile-reporter), can print the
file.

In this example, `json` is the text `{ "name": "Alice", "age": -1, }`. The
`config` and the `registry` are from
[Getting started](../getting-started.md#create-a-config).

```typescript
import { jsonSyntaxErrorMessage } from "@hyperjump/browser";
import { BASIC, validate } from "@hyperjump/json-schema";
import type { OutputError } from "@hyperjump/json-schema";
import { VFile } from "vfile";
import { reporter } from "vfile-reporter";

const messageFor = (error: OutputError) => error.source === "json"
  ? jsonSyntaxErrorMessage(error)
  : `Fails the constraint at '${error.absoluteKeywordLocation}'`;

const file = new VFile({ path: "person.json", value: json });
const personUri = "https://example.com/person";
const result = await validate(config, personUri, String(file), {
  registry,
  input: "json",
  output: BASIC
});

for (const error of result.errors) {
  const message = file.message(messageFor(error), {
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

A validation error doesn't come with text, so what it says is up to you.
See [Messages](../guides/output.md#messages) for what to build one from. A
syntax error doesn't have text either, but `jsonSyntaxErrorMessage` from
`@hyperjump/browser` describes one, like
`"Trailing commas are not allowed"`. A failed constraint is an error, so
the example sets `fatal`. Syntax errors stay warnings.

A `SchemaMessage`, from a `SchemaError`'s `messages` or from
[`lint`](../linting/from-code.md), has its own `message`, so you can pass
that to `file.message` with its `place`, `ruleId`, and `source` the same
way. Its `severity` says whether it's an error.
