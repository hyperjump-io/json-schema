# Reporting errors

Errors are plain data, but when you validate JSON text, each one has a
`place`, which is enough to report it the way unified tools do. Add each
error to a [`VFile`](https://github.com/vfile/vfile) with `file.message`,
giving it your text and the error's `place`, `ruleId`, and `source`. Then
[`vfile-reporter`](https://github.com/vfile/vfile-reporter), or any other
unified reporter, prints it with its position. Install them with
`npm install vfile vfile-reporter`.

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
const result = await validate(config, uri, String(file), { input: "json", output: BASIC });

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
`"Trailing commas are not allowed"`. A failed constraint is an error, so the example sets `fatal`,
and a syntax error the parser recovered from stays a warning.

A `SchemaMessage`, from a `SchemaError`'s `messages` or from
[`lint`](../linting/from-code.md), has its own `message`, so you can pass
that to `file.message` with its `place`, `ruleId`, and `source` the same
way. Its `severity` says whether it's an error.
