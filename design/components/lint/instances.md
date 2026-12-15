# Linting instances

Planned. Only what the unknown-properties rule reads is built (see
[What's evaluated](../validation-api/annotations.md#whats-evaluated)).
Lint checks schemas, and validation checks instances. Some things about an instance are only known from its schema
but aren't errors: a property the schema doesn't mention is valid in an
open schema, but is often a typo. Linting an instance reports those.

## How it fits

`lint` lints instances too. Rules are plugins that walk the instance's
JSON AST after it's validated and annotated, as schema rules walk a
schema document. Rejected: a separate `lintInstance` operation. The CLI
already tells instances from schemas (see
[Schema or instance](https://github.com/hyperjump-io/cli/blob/main/design/components/schema-or-instance.md)),
and `lint` does the same.

- `lint(config, document, options)` takes the document to lint, a URI or
  a value. A new option, `schema`, gives an instance's schema. What the
  document is:
  - With `schema`, an instance of it, whatever its `$schema` says. This
    differs from the CLI, where a file's own `$schema` wins over the
    `defaultSchema` setting.
  - Otherwise, with a `$schema` that's a dialect (`getDialect` finds
    it), a schema, as before.
  - Otherwise, with a `$schema` that isn't a dialect, an instance of the
    schema it names. A dialect with a typo makes the document an instance
    whose schema can't be found, which is an error either way, as in the
    CLI.
  - Otherwise, a schema in the default dialect, as before.
- A valid instance is annotated with `evaluated: true` and the plugins
  run on its JSON document tree. An invalid one gets its syntax and
  validation errors, as error messages, like a schema that can't be
  linted gets its problems. Annotations are attached only to a valid
  instance, so there's nothing for rules to read in an invalid one.
- Messages are `SchemaMessage`s, with the instance document's `uri` and
  `place`. A new field, `location`, is the JSON Pointer of the value a
  message is about, from the node's `location`, for schema messages too.
  A document given as a value has no positions, so before it, a message
  about one couldn't say where it is.
- Rules for both kinds are in one plugin list, so one rule config, in
  code or in the CLI's `.hyperjumprc`, covers both. `lintRule` skips
  trees that aren't schema documents (`json-schema-document`), and a new
  `instanceLintRule` skips trees that aren't instance documents
  (`json-document`). `recommended` has both kinds. `instanceLintRule`
  sorts messages like `lintRule` but applies no `$comment` directives,
  because an instance's `$comment` is data. A rule made with
  `unified-lint-rule` directly runs on both kinds of trees; the
  custom-rules page says so.
- In the CLI, `jsonSchemaValidate` gets an `evaluated` option that
  annotates the tree it validates, and the instance rules in the
  processor run after it. On an invalid instance, rules find no
  `data.evaluated` and the validation errors are the report. That part
  is in `../cli`.
- Rules read `data.annotations` and `data.evaluated` by keyword URI
  (see [Rules](rules.md)), so they need neither the config nor the
  session.
- The type of `lint`'s `document`, `SchemaSource`, is named for schemas.
  Proposed: renaming it `DocumentSource`, for every operation, since
  what it says is true of any document and the parameter names say what
  kind each operation wants.
- The language server is the main use: unknown and deprecated
  properties are what someone editing a config file wants marked.

## Rules

### Unknown properties

A property that no passing schema evaluated: what `unevaluatedProperties`
would see at that object. With `unevaluatedProperties: false` (or
`additionalProperties: false`) it's already an error, so this is for
open schemas.

- "Evaluated" is the kernel's marks, so a property matched by
  `properties` or `patternProperties`, or covered by any
  `additionalProperties` schema, is known, including
  `additionalProperties: true`. That follows
  [Meaning comes from the kernel](../../principles/meaning-from-the-kernel.md)
  and [Lint reports what's true](../../principles/lint-reports-whats-true.md).
  An explicit `additionalProperties: true` describes the properties it
  covers.
- No "did you mean": `data.evaluated` only has names the instance uses,
  and finding the schema's names would mean recording which schemas
  applied to each node.
- Items past what a schema evaluates (`unevaluatedItems`) could be the
  same rule. Open: whether that's ever useful.

#### Getting the marks

The rule reads `data.evaluated`, which annotating with the `evaluated`
option attaches to each object and array (see
[What's evaluated](../validation-api/annotations.md#whats-evaluated)).
It has every mark on an object from every passing application to it.
One schema's marks aren't enough. With
`allOf: [{ properties: { a: { properties: { x: {} } } } }, { properties: { a: { properties: { y: {} } } } }]`,
`a` gets two applications: one marks `x`, the other `y`, and neither is
unknown.

### Deprecated

A property or value whose schema has `deprecated: true`. It's an
annotation for this purpose that nothing else acts on.

### Annotation-only assertions

When `format` doesn't assert (`assertFormats` is off), a value that isn't
in its format. Likewise `contentEncoding`, `contentMediaType`, and
`contentSchema`, which the spec says not to fail validation on: a string
that doesn't decode, doesn't parse as its media type, or doesn't match
its `contentSchema`.

### Value is the default

A value equal to its schema's `default` can be left out. A style rule,
for config files where every default is copied.

### `readOnly` and `writeOnly`

A `readOnly` value in something being written, or a `writeOnly` one in
something being read. The rule needs to be told which way the instance
is going. It matters most for OpenAPI, so it might belong in
`@hyperjump/openapi`.

### Duplicate keys

Not about the schema, but `JSON.parse` keeps only the last value of a
repeated key without saying so, and the instance AST has every one.

## Not rules

- An instance that matches more than one `anyOf` alternative, and
  similar checks on which branches pass, say something about the schema,
  not the instance.
