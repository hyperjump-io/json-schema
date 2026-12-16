# Linting from code

`lint` lints a document, a schema or an instance, and returns what it
finds as data. Use it to lint schemas in a tool of your own. You can also
use it to check schemas your users give you before you accept them.

```typescript
import { lint } from "@hyperjump/json-schema";

const results = await lint(config, "https://example.com/person");

for (const result of results) {
  console.log(`${result.severity}: ${result.message} (${result.url})`);
}
```

```text
warn: 'then' has no effect without 'if' (https://hyperjump.io/json-schema/linting/rules/then-else-without-if/)
```

It finds the schema the same way `compile` does. The URI can be in a
registry, a file, or anywhere [`allowRetrieval`](../guides/retrieval.md)
allows.

You can also give it the schema as a value, as you can to
[`validate`](../guides/validating.md). A value has no positions, so its
results don't have a `place`, but they have a `location`. If it doesn't
have an `$id`, its results' `uri` is a new `urn:uuid:` URI.

```typescript
const results = await lint(config, {
  $schema: "https://json-schema.org/v1",
  type: "object",
  required: ["name"]
});
```

## Instances

To lint an instance, give its schema with the `schema` option. The
instance can be a URI or a value, like a schema.

```typescript
const results = await lint(config, { name: "Jason", nmae: "Jason" }, {
  schema: "https://example.com/person"
});

results[0].message; // "The schema doesn't describe 'nmae'"
results[0].location; // "urn:uuid:…#/nmae"
```

Without the option, `$schema` says what a document is. If it's a dialect,
the document is a schema. If it names another schema, the document is an
instance of that schema. A JSON file that's neither is an error, because
there's nothing to lint it with. The `schema` option wins over a `$schema`
that names another schema.

A schema given the `schema` option is linted as both: as a schema, and as
an instance of that schema. Use it to check a schema against another
meta-schema, like a stricter one of your own. Its schema results come
first.

```typescript
const results = await lint(config, "https://example.com/person", {
  schema: "https://example.com/strict-meta-schema"
});
```

An instance is validated first. An invalid instance isn't annotated, so
rules that read annotations have nothing to report. Its validation errors
are returned as results with a `severity` of `"error"` and the `location`
of the value that failed, and its syntax errors if it's a file. If its
schema has problems, those are returned.

## What's linted

- The whole document the schema is in, including definitions that nothing
  references.
- Not the documents it references. Rules can look at them, for example to
  check that a `$ref` finds a schema. But their problems aren't reported.
  Lint them separately.

## Results

Each result is a `SchemaMessage`, which is a plain object:

| Property | What it is |
| --- | --- |
| `message` | What the rule found |
| `ruleId` | The rule's name, like `"then-else-without-if"` |
| `severity` | `"error"` or `"warn"` |
| `url` | The rule's page. Only for built-in rules. |
| `uri` | The URI of the document |
| `place` | The position in the document. Only present if it was JSON text. |
| `location` | The URI of the value it's about: a schema's canonical URI, or the instance document's URI and a JSON Pointer |
| `source` | `"json-schema-lint"` for lint rules, `"json-schema"` for schema problems and validation errors, `"json"` for syntax errors and the parser's warnings |

`toVFileMessage` turns one into a
[`VFileMessage`](https://github.com/vfile/vfile-message). It prints with its
position.

A schema's text can have a property name more than once. The parser warns
about each one (`duplicate-property-name`), and those warnings come before
the rules' results, as they do in a pipeline. For an instance, they need a
newer `@hyperjump/browser` and aren't reported yet.

A schema with problems can't be linted. Instead, its problems are returned
as results with a `severity` of `"error"`. `lint` doesn't throw for them,
so check for errors before using the schema.

```typescript
const hasErrors = results.some((result) => result.severity === "error");
```

## Choosing rules

The default is the recommended preset. Pass `plugins` to choose other
rules. [Choosing rules](choosing-rules.md) explains the list.

```typescript
import recommended from "@hyperjump/json-schema/lint/recommended";
import thenElseWithoutIf from
  "@hyperjump/json-schema/lint/rules/then-else-without-if";

const results = await lint(config, "https://example.com/person", {
  plugins: [recommended, [thenElseWithoutIf, ["error"]]]
});
results[0].severity; // "error"
```
