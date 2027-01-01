# Linting instances

Lint checks schemas, and validation checks instances. Some things about
an instance are only known from its schema but aren't errors: a property
the schema doesn't mention is valid in an open schema, but is often a
typo. Linting an instance reports those.

`lint`, `unknown-value`, `deprecated-value`, `invalid-content`, and
`invalid-format` are built. Each proposed rule's outcome is under
[Rules](#rules).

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
  - With a `$schema` that's a dialect (`getDialect` finds it), a schema,
    as before. With `schema` too, it's also an instance of that schema,
    and it's linted as both, for example against a newer or stricter
    meta-schema. The schema messages come first. A schema with problems
    gets only those, as it isn't linted. Rejected: `schema` making it
    only an instance, which was built first.
  - Otherwise, with `schema`, an instance of it, whatever its `$schema`
    says. This differs from the CLI, where a file's own `$schema` wins
    over the `defaultSchema` setting. The CLI picks one kind for a file,
    so linting both there would need its own setting.
  - Otherwise, with a `$schema` that isn't a dialect, an instance of the
    schema it names. A dialect with a typo makes the document an instance
    whose schema can't be found, which is an error either way, as in the
    CLI.
  - Otherwise, a value is a schema in the default dialect, as before.
    JSON text, like a `.json` file, is an error (`ERR_NOT_A_SCHEMA`), an
    instance that doesn't say what it's an instance of. A
    `.schema.json` file is a schema.
- A URI is browsed as before. `jsonOrSchemaMediaType` already reads
  `.json` text whose `$schema` isn't a dialect as JSON, so a JSON
  document is an instance. A value's `$schema` is checked with
  `getDialect` before anything is added to the registry, because an
  instance isn't a schema to add to it.
  Rejected: reading every document as plain JSON and deciding what it is
  in `lint`, as the CLI does. The media types already decide it, with
  `defaultDialects` and OpenAPI, so `lint` would rebuild that, and a
  registry's schemas can't be read as plain JSON: the registry needs the
  schema media type's definitions to index them, and it gives a session
  the resolved document, made once for every session, not text.
  Rejected too: detecting a value with the media type, by parsing it as
  text at its `urn:uuid:` URI. The document isn't in the session, which
  only has what it retrieved or its registry gave it, so rules that look
  up the value's own schemas through the session fail. A schema value is
  in the registry, which skips that media type. The value would also get
  positions in text nobody wrote. A value has no URL for
  `defaultDialects`, so `getDialect` on its `$schema` is all the
  detecting it needs.
- A schema linted as an instance is a copy of its schema tree as plain
  JSON (`plainJson` in `lint.js`): every node is `json`, a reference is
  the JSON it's written as, and locations are the document's URL and a
  pointer, not each resource's. The copy keeps positions. The schema
  tree itself can't be the instance: it's the session's cached tree,
  which annotating would write into, and its nodes aren't plain JSON.
  Rejected: making it again from its value (`jsonValue`), which was
  built first and lost positions, and parsing its text again, which
  `browse` doesn't keep.
- A syntax error in an instance found by URI is its one message: browser's
  JSON media type throws on the first one.
- Linting an instance (`src/operations/lint-instance.js`) is loaded when
  the document is one, like `lint/recommended`, because it needs the
  compiler and the annotator. Imported up front, they made v1-lint's
  bundle 277.4 kB up front instead of 169.1 kB.
- An instance is linted as a pipeline lints it: `jsonSchemaValidate`
  with `evaluated` and `formats`, then the rules, in one processor
  (`lint-instance.js`). So `lint` and the CLI validate and annotate an
  instance the same way. Annotations are attached only to a valid
  instance, so rules that read them find nothing in an invalid one, and
  its syntax and validation errors are the report. Each validation
  error's ancestor is the value that failed, so it has a location, in a
  pipeline too. Rejected: validating with `annotatorFor` and making the
  messages in `lint-instance.js`, which was built first, and duplicated
  `jsonSchemaValidate`.
- Messages are `SchemaMessage`s, with the instance document's `documentUri`
  and `place`. `valueLocation` is the URI of the value a message is
  about, from the node's `location`, for schema messages too. A document
  given as a value has no positions, so before it, a message about one
  couldn't say where it is. It's a URI, not a JSON Pointer as planned,
  because a schema node's `location` is relative to its schema resource,
  so the pointer alone would be wrong in an embedded resource. A rule
  reports a node with `{ ancestors: [node] }`, from which vfile also
  takes the position. Every built-in rule does. A property's location is
  its value's, and a property name has none.
- A rule page's example for an instance rule is a `json schema` block
  and a `json instance` block, linted as an instance of it
  (`rule-pages.test.js`). The site's renderer,
  [`expressive-code-json-schema.js`](https://github.com/hyperjump-io/hyperjump.io),
  needs to know them too.
- Rules for both kinds are in one plugin list, so one rule config, in
  code or in the CLI's `.hyperjumprc`, covers both. `lintRule` skips
  trees that aren't schema documents (`json-schema-document`), and a new
  `instanceLintRule` skips trees that aren't instance documents
  (`json-document`). `recommended` has both kinds. `instanceLintRule`
  sorts messages like `lintRule` but applies no `$comment` directives,
  because an instance's `$comment` is data. A rule made with
  `unified-lint-rule` directly runs on both kinds of trees; the
  custom-rules page says so.
- `jsonSchemaValidate` annotates the tree it validates with what the
  instance rules in its pipeline need (`needs`, in `rule-needs.js`), so a
  rule can't find nothing because an option was forgotten, and nothing is
  annotated without one. It reads them from the processor's `attachers`,
  as `lintRule` does for directives, because the rules come after it.
  - A rule that doesn't say what it needs gets everything, so leaving
    `needs` out costs time and not messages.
  - The `evaluated` and `formats` options are for other plugins that read
    the tree. If one is `false`, or there's no processor to read, a rule
    that needs it fails the file when it runs, not before: the CLI turns
    them off for an OpenAPI document, which instance rules don't run on.
  - Rejected: requiring the options, with an error without them.
    `recommended` has rules that need each one, so everyone who uses it
    would have to set both.
  - Rejected: throwing in the rule. `unified-lint-rule` makes that a
    message with the rule's severity, on every file.
- Rules read `data.annotations` and `data.evaluated` by keyword URI
  (see [Rules](rules.md)), so they need neither the config nor the
  session.
- Every operation's document is a `DocumentSource`, named for any
  document, and the parameter names say what kind each operation wants.
  It was `SchemaSource`, named for schemas.
- The language server is the main use: unknown and deprecated
  properties are what someone editing a config file wants marked.

## Rules

### Unknown values

`unknown-value`: a property or item that no passing schema evaluated:
what `unevaluatedProperties` or `unevaluatedItems` would see there. With `unevaluatedProperties: false` (or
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
- The instance's top-level `$schema` isn't reported, because it names the
  instance's schema, as editors use it. Elsewhere, `$schema` is a
  property like any other.
- Marks say which values are unknown, but not enough about the schema to say
  why, so if there are any, the rule evaluates the instance again with an
  evaluation plugin that keeps the keywords of the passing schemas each
  object and array has (`src/lint/descriptions.js`). It gets the compiled
  schema from `file.data.jsonSchemaCompiled`. With them:
  - A value whose schemas only annotate it can be anything, so nothing in it
    is reported. Otherwise, a schema couldn't say that a value is any JSON.
  - Nothing is reported in a value that `const` or `enum` spells out.
  - If no keyword is about an object's properties or an array's items, that's
    reported once, on the object or array, because it's the schema that's
    missing something.
  - A property the schemas have a close name for gets "Did you mean", if the
    object doesn't have that one and the name isn't so short that most names
    are close.
- `contains` in 2019-09 doesn't describe items, because it doesn't mark them.
- Items are reported like properties, by index, at the item: what
  `prefixItems`, `items`, and `contains` don't
  evaluate. Only the value nothing evaluated is
  reported, not what's in it, since no schema applies to anything
  inside it.
- One rule for properties and items, `unknown-value`. It was
  `unknown-property`, for properties only. Rejected: a separate
  `unknown-item`.

#### Getting the marks

The rule reads `data.evaluated`, which annotating with the `evaluated`
option attaches to each object and array (see
[What's evaluated](../validation-api/annotations.md#whats-evaluated)).
It has every mark on an object from every passing application to it.
One schema's marks aren't enough. With
`allOf: [{ properties: { a: { properties: { x: {} } } } }, { properties: { a: { properties: { y: {} } } } }]`,
`a` gets two applications: one marks `x`, the other `y`, and neither is
unknown.

### Deprecated values

`deprecated-value`: a value whose schema has `deprecated: true`. It's an
annotation for this purpose that nothing else acts on.

- It reads the `deprecated` annotation, so any one passing schema that
  says `true` deprecates the value. `false` isn't an annotation.
- A property is reported at its name, with its property before it in
  `ancestors` for the location, so an editor can strike the name through.
  An item or the root is reported at its value, as "This value is
  deprecated".
- If only the property's value is deprecated, like a `const` in an
  `anyOf`, the value is reported instead of the name. The property is
  deprecated if the schema that says so applies whatever the value is:
  everything between it and the property lowers to `apply` or `all`, like
  `$ref` and `allOf`. Annotations don't say how a schema was applied, so if
  a property has a deprecated value, the rule evaluates the instance again
  with an evaluation plugin. It gets the compiled schema from
  `file.data.jsonSchemaCompiled`, which `jsonSchemaValidate` sets. Rejected:
  recording it with every annotation, which every annotated instance would
  pay for, and "'status' is deprecated" for both, which is wrong for a
  value.
- Only values whose own schema says so are reported, not everything
  inside a deprecated value.
- It's named for values, not properties, because items and the root can
  be deprecated too.

### Annotation-only assertions

When `format` doesn't assert (`assertFormats` is off), a value that isn't
in its format. Likewise `contentEncoding`, `contentMediaType`, and
`contentSchema`, which the spec says not to fail validation on: a string
that doesn't decode, doesn't parse as its media type, or doesn't match
its `contentSchema`. They're two rules, because content can be checked
from the annotations alone, and a format can't.

#### Invalid content

`invalid-content` reads the `contentEncoding` and `contentMediaType`
annotations and checks the string itself, so it needs nothing from the
config.

- It checks RFC 4648's encodings: `base64`, `base64url`, `base32`,
  `base32hex`, and `base16`. They need their padding, except `base64url`,
  which is usually written without it. `base16` can be in either case.
  `7bit` has to be ASCII, and `8bit` and `binary` are any string.
  `quoted-printable` and unknown encodings aren't checked.
- `base64` can have line breaks. Draft-07 refers to the one in MIME
  (RFC 2045), which wraps lines, and later drafts to the one in RFC 4648,
  which doesn't, but an annotation doesn't say which dialect it's from.
- Messages say what's wrong with the value, not which keyword says so,
  because whoever edits the instance might not know the schema.
- JSON (`application/json` and `+json`) and JSON Web Tokens
  (`application/jwt` and `+jwt`) are checked, after decoding and reading
  the bytes as UTF-8, and only when there's one encoding or none and it's
  one it decodes. Otherwise the content isn't known. A token needs the
  parts of a signed or encrypted one and a header that's a JSON object.
  Its signature isn't checked, because that needs a key. Rejected:
  `text/html`, because any string is HTML; XML and YAML, which need a
  parser; and `text/csv`, which has no strict definition.
- `contentSchema` isn't checked. It means validating the decoded content
  against a schema, which needs the compiler and so the config.
- A string is reported at its value, not its property's name: it's the
  content that's wrong.

#### Invalid formats

`invalid-format` reads `data.invalidFormats`, which annotating with the
`formats` option attaches (see
[Formats that don't assert](../validation-api/annotations.md#formats-that-dont-assert)).
`lint` annotates an instance with it, and `jsonSchemaValidate` takes it
as an option.

- Only formats the config defines are checked, so what's reported depends
  on the config: `fullFormats` adds the Unicode ones.
- Where formats assert, a failing format is a validation error, so the
  rule has nothing to report.
- It's only reported if the instance would be invalid if formats
  asserted. Where they don't, a value passes every alternative that only
  has a `format`, so with `anyOf: [{ format: "ipv4" }, { format: "ipv6" }]`,
  every address isn't in one of them. If there's a value that isn't in a
  format, the rule evaluates the instance again with the formats in the
  kernel asserting, and reports the ones that make it fail
  (`src/lint/failed-formats.js`). It gets the compiled schema from
  `file.data.jsonSchemaCompiled`. Rejected: changing
  `data.invalidFormats`, which says what's true of a value, whatever else
  applies to it.
- A value is reported at its value, like content, once, with every format
  it isn't in. A property name (`propertyNames`) is reported at the name.

### Value is the default

Dropped. A value equal to its schema's `default` could be left out, a
style rule for config files where every default is copied. What came up:
`required` isn't an annotation, so the rule couldn't tell a property that
can't be left out, and leaving a value out only keeps its meaning for a
reader that applies defaults.

### `readOnly` and `writeOnly`

Skipped for now. A `readOnly` value in something being written, or a
`writeOnly` one in something being read. Nothing in an instance says which
way it's going, so it would have been configured: two rules with no
options, `read-only-value` and `write-only-value`, off by default, was the
proposal. In OpenAPI the direction is known from where an example is, so
examples in an OpenAPI document are a document rule for
`@hyperjump/openapi`, not an instance rule.

### Duplicate keys

Not a rule. The parser already warns about a property name an object has
more than once (`duplicate-property-name`), and a pipeline, like the CLI's,
reports it. `lint` lost it, for schemas and instances, because the
documents it reads come from media types that kept only the parser's
errors.

- A schema document parsed from text keeps the warnings
  (`resolve-text.js`, as `warnings` on the schema document), and `lint`
  reports them before the rules' messages. A schema with problems has
  them in its `SchemaError` after the problems, so `lint` still reports
  them.
- An instance's are on its document, from browser's JSON media type
  (`document.warnings`, since browser 2.3.0), and `lint` reports them
  first too, even when the instance's schema has problems, because
  they're about the instance. An instance given as a value has none.
- Rejected: a `duplicate-property-name` rule that finds them from
  `duplicateNames` in the tree. A pipeline would report each one twice,
  and it rebuilds what the parser already found.

## Not rules

- An instance that matches more than one `anyOf` alternative, and
  similar checks on which branches pass, say something about the schema,
  not the instance.
