# Validating JSON files (`src/validate/`)

`jsonSchemaValidate({ compiled })` is a unified plugin that validates a
JSON AST from `rejsonParse` against a compiled schema. It's how the CLI
validates instances, and how other unified tools can.

- It takes a `CompiledSchema`, not a schema URI. Compiling is the caller's
  business: which session, registries, and `allowRetrieval`, and whether a
  validator is shared between files.
- Each BASIC error is added with `file.message` as `fatal: true`,
  described by `outputErrorMessage`, with the keyword URI as the rule ID
  and `json-schema` as the source, as in the output. The tree isn't
  changed.
- Syntax errors are the parser's to report. Values that couldn't be
  parsed aren't evaluated, so they add no errors of their own.
