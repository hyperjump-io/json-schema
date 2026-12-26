# Output and errors

By default, validation only says whether a value is valid. To find out why
it isn't, pass an output format as the `output` option.

| Output | Result | Description |
| --- | --- | --- |
| `FLAG` (the default) | `boolean` | Says only whether the value is valid. It's the fastest. |
| `BASIC` | `BasicOutput`: `{ valid, errors }` with a flat list of errors | For reporting each problem |
| `DETAILED` | `DetailedOutput`: `{ valid, errors }` with errors nested by schema structure | For explaining how a failure in a subschema made its parent fail |

The result's type depends on the format. `result.errors` is only there when
you ask for errors.

`BASIC` and `DETAILED` aren't in your bundle unless you import them.

Asking for errors doesn't slow down valid values. Every value is checked
the fast way first, and its errors are worked out only if it's invalid. The
exception is when you use [plugins](../extending/plugins.md#performance),
because then everything happens in one slower evaluation.

## The examples

Most of the examples on this page validate `{ "age": -1 }` against this
schema. The value has two problems: `age` is below the `minimum`, and `name`
is missing.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://example.com/person",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "age": { "type": "integer", "minimum": 0 }
  },
  "required": ["name"]
}
```

The schema is in a [registry](loading-schemas.md#registries), which each
call gets with the `registry` option. The results show only each error's
`absoluteKeywordLocation` and `instanceLocation`.
[What's in an error](#whats-in-an-error) has the rest.

## BASIC

A flat list of what failed. When you validate JSON text or a node with
positions, the errors are in the order their values start in the text.
A JavaScript value has no positions, so its errors are in the order they
were found, which can be different.

```typescript
import { BASIC, validate } from "@hyperjump/json-schema";

const personUri = "https://example.com/person";
const result = await validate(config, personUri, { age: -1 }, {
  registry,
  output: BASIC
});
```

```json
{
  "valid": false,
  "errors": [
    {
      "absoluteKeywordLocation": "https://example.com/person#/properties/age/minimum",
      "instanceLocation": "/age"
    },
    {
      "absoluteKeywordLocation": "https://example.com/person#/required",
      "instanceLocation": ""
    }
  ]
}
```

Some keywords fail only because their subschemas failed, the way
`properties` fails here because `/age` failed `minimum`. Those keywords
don't get an error of their own, since the subschema errors already
explain them. A keyword like `anyOf` does get one, along with the errors
from its subschemas.

## DETAILED

The same errors, nested under the keywords that applied them. Here,
`minimum` is nested under `properties`, which applied its schema to
`/age`.

```typescript
import { DETAILED, validate } from "@hyperjump/json-schema";

const result = await validate(config, personUri, { age: -1 }, {
  registry,
  output: DETAILED
});
```

```json
{
  "valid": false,
  "errors": [
    {
      "absoluteKeywordLocation": "https://example.com/person#/properties",
      "instanceLocation": "",
      "errors": [
        {
          "absoluteKeywordLocation": "https://example.com/person#/properties/age/minimum",
          "instanceLocation": "/age"
        }
      ]
    },
    {
      "absoluteKeywordLocation": "https://example.com/person#/required",
      "instanceLocation": ""
    }
  ]
}
```

Nesting helps most with a keyword like `anyOf`, where you need to know which
errors belong to it. This schema needs either an `email` or a `phone`:

```typescript
import type { Draft202012Schema } from "@hyperjump/json-schema/draft-2020-12";

const contact = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://example.com/contact",
  anyOf: [
    { required: ["email"] },
    { required: ["phone"] }
  ]
} satisfies Draft202012Schema;

const result = await validate(config, contact, { name: "Jason" }, {
  output: DETAILED
});
```

```json
{
  "valid": false,
  "errors": [
    {
      "absoluteKeywordLocation": "https://example.com/contact#/anyOf",
      "instanceLocation": "",
      "errors": [
        {
          "absoluteKeywordLocation": "https://example.com/contact#/anyOf/0/required",
          "instanceLocation": ""
        },
        {
          "absoluteKeywordLocation": "https://example.com/contact#/anyOf/1/required",
          "instanceLocation": ""
        }
      ]
    }
  ]
}
```

With `BASIC`, the same three errors are in one list, which can look like
both properties are required.

## What's in an error

An error is an `OutputError`: either a `ValidationError` from a keyword
that failed, or a `JsonSyntaxError` when you validate
[JSON text](validating.md#json-text). You can tell them apart by their
`source`:

```typescript
for (const error of result.errors) {
  if (error.source === "json-schema") {
    error.instanceLocation; // A ValidationError's
  }
}
```

A validation error is plain data:

| Property | Description |
| --- | --- |
| `source` | `"json-schema"` |
| `ruleId` | The URI of the definition of the keyword that failed, like `https://json-schema.org/keyword/minimum`. Dialects where a keyword works the same way share its definition. One whose meaning changed has its own, like draft-04's `https://json-schema.org/keyword/draft-04/minimum`. |
| `absoluteKeywordLocation` | Where the keyword is: the schema's URI with a JSON Pointer to the keyword. For a schema in a file, it's relative to the working directory, like `schemas/person.schema.json#/properties/age/minimum`, so it doesn't reveal where your files are. |
| `instanceLocation` | A JSON Pointer to the value that failed. `""` is the whole value. |
| `place` | The line and column of the value in the JSON text. Only present when you validate JSON text or a node with positions. |
| `errors` | The errors that made this keyword fail. Only in `DETAILED`. |

### Errors from a `false` schema

A `false` schema doesn't have a keyword to blame, so when a value fails one,
the error is about the schema itself. The usual case is
`additionalProperties: false`. The error's `instanceLocation` is the
property that isn't allowed, its `absoluteKeywordLocation` is where the
`false` is, and its `ruleId` is always `https://json-schema.org/validation`.

### Syntax errors

A syntax error has a `source` of `"json"`, a `ruleId` like
`"trailing-comma"`, and a `place`, but no locations.

## Messages

Errors don't come with messages. A good message depends on who's reading
it, so that's left to you or to another output format.

To write your own messages, first check whether `ruleId` is
`https://json-schema.org/validation`, which means that the value
[isn't allowed at all](#errors-from-a-false-schema). For any other error,
switch on the keyword's name, which is the last segment of
`absoluteKeywordLocation`, and use `instanceLocation`. If you need to tell
apart keywords that mean different things in different dialects, switch on
`ruleId` instead. To get the keyword's value, look it up at
`absoluteKeywordLocation` in your schema.

To report errors with their line and column, such as in an editor or on
the command line, see [Reporting errors](../unified/reporting-errors.md).

To add an output format of your own, see
[Custom output formats](../extending/output-formats.md).
