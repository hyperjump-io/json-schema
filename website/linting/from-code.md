# Linting from code

`lint` lints a document, either a schema or an instance, and returns what
it finds as data. You can use it to lint schemas in a tool of your own, or
to check schemas your users give you before you accept them.

```typescript
import { lint } from "@hyperjump/json-schema";

const results = await lint(config, "https://example.com/person");

for (const result of results) {
  console.log(`${result.severity}: ${result.message} (${result.helpUrl})`);
}
```

```text
warn: 'then' has no effect without 'if' (https://hyperjump.io/json-schema/linting/rules/then-else-without-if/)
```

It finds the schema the same way `compile` does, so the URI can be in a
registry, a file, or anywhere [`allowRetrieval`](../guides/retrieval.md)
allows.

You can also give it the schema as a value, as you can to
[`validate`](../guides/validating.md). Because a value has no positions,
its results have a `valueLocation` but no `place`. If the value doesn't have an
`$id`, its results' `documentUri` is a new `urn:uuid:` URI.

```typescript
const results = await lint(config, {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "object",
  required: ["name"]
});
```

## Instances

To lint an instance, give its schema with the `schema` option. Like a
schema, the instance can be a URI or a value.

```typescript
const results = await lint(config, { name: "Jason", nmae: "Jason" }, {
  schema: "https://example.com/person"
});

results[0].message; // "The schema doesn't describe 'nmae'"
results[0].valueLocation; // "urn:uuid:…#/nmae"
```

Without the option, `$schema` says what a document is: if it's a dialect,
the document is a schema, and if it names another schema, the document is
an instance of that schema. A JSON file that's neither is an error,
because there's nothing to lint it with. When you give the `schema`
option, it wins over a `$schema` that names another schema.

If you give a schema the `schema` option, it's linted as both a schema and
an instance of that schema, with its schema results first. That lets you
check a schema against another meta-schema, like a stricter one of your
own.

```typescript
const results = await lint(config, "https://example.com/person", {
  schema: "https://example.com/strict-meta-schema"
});
```

An instance is validated before it's linted. An invalid instance isn't
annotated, so rules that read annotations have nothing to report on it.
You get its validation errors as results with a `severity` of `"error"`
and the `valueLocation` of the value that failed, along with its syntax errors
if it's a file. If its schema has problems, you get those.

## What's linted

- The whole document the schema is in, including definitions that nothing
  references.
- Not the documents it references. Rules can look at them, for example to
  check that a `$ref` finds a schema, but their problems aren't reported,
  so lint them separately.

## Results

Each result is a `SchemaMessage`, which is a plain object:

| Property | What it is |
| --- | --- |
| `message` | What the rule found |
| `ruleId` | The rule's name, like `"then-else-without-if"` |
| `severity` | `"error"` or `"warn"` |
| `helpUrl` | The rule's page. Only if the rule has one, as every built-in rule does. |
| `documentUri` | The URI of the document |
| `place` | The position in the document. Only present if it was JSON text. |
| `valueLocation` | The URI of the value it's about: a schema's canonical URI, or the instance document's URI and a JSON Pointer |
| `source` | `"json-schema-lint"` for lint rules, `"json-schema"` for schema problems and validation errors, `"json"` for syntax errors and the parser's warnings |

To report them with their positions, see
[Reporting errors](../unified/reporting-errors.md).

When the text of a schema or an instance has the same property name more
than once, the parser warns about each one (`duplicate-property-name`).
Those warnings come before the rules' results, as they do in a pipeline.

A schema with problems can't be linted, so `lint` returns its problems
instead, as results with a `severity` of `"error"`. It doesn't throw for
them, which means you need to check for errors before you use the schema.

The exception is a syntax error the parser can recover from, like a trailing
comma. If those are the only errors, the schema is still linted, and you get the
syntax errors first, followed by what the rules find.

```typescript
const hasErrors = results.some((result) => result.severity === "error");
```

## Choosing rules

By default, `lint` uses the recommended preset. To choose other rules, pass
`plugins`, a list that [Choosing rules](choosing-rules.md) explains.

```typescript
import recommended from "@hyperjump/json-schema/lint/recommended";
import thenElseWithoutIf from
  "@hyperjump/json-schema/lint/rules/then-else-without-if";

const results = await lint(config, "https://example.com/person", {
  plugins: [recommended, [thenElseWithoutIf, ["error"]]]
});
results[0].severity; // "error"
```
