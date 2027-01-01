# Linting schemas

A schema can be valid and still not mean what its author meant. A `then`
without an `if` does nothing. A misspelled property in `required` rejects
the objects it was meant to allow. A `minimum` above the `maximum` means no
number is valid. JSON Schema allows all of these, so validation can't tell
you about them, but lint rules can.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  },
  "required": ["nmae"]
}
```

```text
7:16-7:22 warning 'nmae' isn't defined by 'properties' or 'patternProperties', so it can have any value  undefined-required  json-schema-lint
```

Every rule has a page, with examples, that explains what it reports, why
it matters, and how to fix it. Each message links to its
rule's page, with `helpUrl` in the results of `lint` and `url` in a unified
pipeline.

## Linting instances

An instance can be valid and still be wrong. Where a schema allows
properties it doesn't describe, a misspelled property is valid, and
validation can't tell you about it, but lint rules for instances can. For
example, if `person.schema.json` only describes `name`, this instance is
valid, but the linter reports `nmae`:

```json
{ "$schema": "./person.schema.json", "nmae": "Jason" }
```

```text
1:38-1:53 warning The schema doesn't describe 'nmae'. Did you mean 'name'?  unknown-value  json-schema-lint
```

The same linter lints both, and it reads `$schema` the way editors do to
tell them apart. A document whose `$schema` is a dialect is a schema, and
one whose `$schema` names another schema is an instance of that schema.
Schema rules and instance rules share one list, and each rule only lints
its own kind of document, so one configuration covers both.

## Running the linter

- **From code** with [`lint`](from-code.md), which returns the problems
  as data. Use it in a tool of your own or to lint schemas your users give
  you.
- **In a [unified](https://unifiedjs.com/) pipeline** with
  [`jsonSchemaResolve`](../unified/linting-in-a-pipeline.md) and the rules
  as plugins.

Both use the same rules and the same configuration.

## Errors and warnings

Most rules in the recommended preset are warnings. The few that are errors
find schemas that can't be compiled or that the spec doesn't allow, like a
`$ref` that doesn't find a schema.

Problems that make a schema invalid, like a `minLength` of `-1`, aren't
lint rules at all. They're always errors, and you can't turn them off. The
rules don't run on a schema that has one, so you only see those problems
until you fix them. The exception is a syntax error the parser can recover
from, like a trailing comma. If those are the only errors, the rules still
run.

## In this section

- [Rules](rules/README.md): every rule with examples
- [Choosing rules](choosing-rules.md): the recommended preset, severities,
  and options
- [Configuration comments](configuration-comments.md): turning rules off in
  a schema
- [Linting from code](from-code.md)
- [Writing lint rules](../extending/lint-rules.md)
