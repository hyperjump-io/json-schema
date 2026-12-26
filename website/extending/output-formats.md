# Custom output formats

An output format decides what validation returns. You choose one with the
`output` option. A format is a value like the built-in `BASIC`, so you use
yours the same way. A custom format is useful when you want errors in the
shape your application or API already uses, or with your own messages.

The easiest way to make one is to build on `BASIC`, which already finds
every error. This one turns the errors into messages:

```typescript
import { jsonSyntaxErrorMessage } from "@hyperjump/browser";
import { BASIC } from "@hyperjump/json-schema";
import type { OutputError, OutputFormat } from "@hyperjump/json-schema";

const messages: Record<string, string> = {
  minimum: "is too small",
  required: "is missing a property",
  type: "is the wrong type"
};

const falseSchema = "https://json-schema.org/validation";

const describe = (error: OutputError) => {
  if (error.source === "json") {
    return jsonSyntaxErrorMessage(error);
  }

  const where = error.instanceLocation || "The value";
  if (error.ruleId === falseSchema) {
    return `${where} isn't allowed`;
  }

  const keyword = error.absoluteKeywordLocation.split("/").at(-1) ?? "";
  return `${where} ${messages[keyword] ?? "is invalid"}`;
};

type Messages = { valid: boolean; messages: string[] };

const MESSAGES: OutputFormat<Messages> = () => {
  const basic = BASIC();
  return {
    plugin: basic.plugin,
    output: (valid, syntaxErrors) => {
      const { errors } = basic.output(valid, syntaxErrors);
      return { valid, messages: errors.map(describe) };
    }
  };
};

const result = await validate(config, "https://example.com/person",
  { age: -1 }, { output: MESSAGES });
```

A format is an `OutputFormat<R>`, where `R` is its result type. Validation
returns an `R`, so `result` is a `Messages`:

```json
{
  "valid": false,
  "messages": ["/age is too small", "The value is missing a property"]
}
```

An error from a `false` schema, like `additionalProperties: false`, isn't
from a keyword, so `describe` checks for its `ruleId` first. The other
messages are keyed by the keyword's name, the end of
`absoluteKeywordLocation`, so they work in every dialect. To tell apart
keywords that mean different things in different dialects, use `ruleId`, the
URI of the keyword's definition.

## How it works

A format is a function. It's called for each validation that uses it, and
it returns:

- `plugin`: an [evaluation plugin](plugins.md) that collects what the format
  needs while the value is evaluated.
- `output(valid, syntaxErrors)`: the result. `syntaxErrors` are from parsing
  JSON text, so for any other input the list is empty.

A location in a schema file would reveal where your files are, which is
why `BASIC` and `DETAILED` show it relative to the working directory. If
your format reports locations from its own plugin, do the same with
`relativeFileUrl`:

```typescript
import { relativeFileUrl } from "@hyperjump/json-schema";

relativeFileUrl(keyword.absoluteKeywordLocation);
// "schemas/person.schema.json#/properties/age/minimum"
```

A URI that isn't a `file:` URI is returned as is.

A value is evaluated the fast way first, without the plugin, and the plugin
only runs if the value is invalid. That means `output(true, [])` can be
called before the plugin has seen anything.
