# Invalid schemas

Schemas are validated before they're used, so a schema with a mistake,
like a `minLength` of `-1` or a misspelled type name, can't be
used. Instead, `validator` throws a `SchemaError` that lists every
problem in the document.

```typescript
import {
  SchemaError,
  SchemaRegistry,
  validator
} from "@hyperjump/json-schema";

const registry = new SchemaRegistry().with(`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://example.com/bad",
  "minLength": -1,
  "type": "strnig"
}`);

try {
  await validator(config, "https://example.com/bad", { registry });
} catch (error) {
  if (!(error instanceof SchemaError)) {
    throw error;
  }

  for (const { message, valueLocation } of error.messages) {
    console.log(valueLocation);
    console.log(`  ${message}`);
  }
}
```

```text
https://example.com/bad#/minLength
  Expected a non-negative integer
https://example.com/bad#/type
  Expected one of 'null', 'boolean', 'object', 'array', 'number', 'string', 'integer', or an array of them
```

The error's own `message` summarizes them:

```text
The schema at 'https://example.com/bad' is invalid: Expected a non-negative integer (and 1 more problem)
```

## What makes a schema invalid

A schema is invalid if there's a mistake anywhere in its document. For
example, this schema can't be used, even though nothing references the
definition with the mistake:

```json {5}
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "string",
  "$defs": {
    "unused": { "minLength": -1 }
  }
}
```

If the schema is JSON text, a syntax error makes it invalid too, even a small
one like a trailing comma.

The documents a schema references have to be valid as well. `validator`
stops at the first document that has mistakes, so the `SchemaError` lists
the problems in that document only. If another document has mistakes too,
you find out after you fix the first one.

### Misspelled keywords

Whether a misspelled keyword, like `minLenght`, is an error depends on the
dialect. In v1, it's an error. In the other dialects, it's an unknown
keyword, which is allowed, so the schema compiles and the keyword doesn't
validate anything. The
[`unknown-keyword`](../linting/rules/unknown-keyword.md) lint rule finds
these and suggests the right name.

### Other errors

A `SchemaError` is only for problems in a schema document. If a reference
doesn't find a schema, for example, or the config doesn't have a schema's
dialect, `validator` throws a different error. See
[When a schema can't be loaded](loading-schemas.md#when-a-schema-cant-be-loaded).

## What's in a message

`messages` are `SchemaMessage`s, which are plain objects:

| Property | Description |
| --- | --- |
| `message` | What's wrong, like `"Expected a non-negative integer"` |
| `documentUri` | The URI of the document with the problem |
| `valueLocation` | The URI of the value with the problem, like `https://example.com/bad#/minLength`. Not every problem has one. A syntax error, for example, doesn't. |
| `place` | The line and column of the problem. Only present if the schema was JSON text. To get it, add schemas as text. See [Loading schemas](loading-schemas.md#json-text-or-a-value). Files and HTTP responses are always text. |
| `origin` | Where the schema came from, like `schemas/bad.json`. Only present for a schema in a registry that was added with an `origin`. See [Loading schemas](loading-schemas.md#where-a-schema-came-from). |
| `ruleId` | What was checked. For a keyword's value, it's the keyword's URI. Otherwise it's an id like `"unknown-keyword"`. |
| `source` | `"json-schema"`, or `"json"` for a problem with the JSON text |
| `severity` | `"error"` for a problem that makes the schema invalid. A property name that's in an object more than once is only a `"warn"`, so you only see it along with an error. |

To report them with their positions, see
[Reporting errors](../unified/reporting-errors.md).

## Finding problems during development

Lint your schemas to find problems before your application runs.
[`lint`](../linting/from-code.md) returns a schema's problems instead of
throwing them. It also finds mistakes that don't make a schema invalid, like
a misspelled keyword. It only reports what's in the document you give it, so
lint each document your schemas reference too.
