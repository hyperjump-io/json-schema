# Linting from code

`lint(config, uri)` (`src/operations/lint.js`) lints a schema document
without a unified pipeline. It takes a URI, not a schema value, because
it lints a document, and a value's document would only be the value.

- It lints the whole document `uri` is in, like `bundle`, including
  definitions nothing references, as a unified pipeline does. Rejected:
  rules that check one schema from an entry point, as `compile` lowers. A
  file of shared definitions would get almost nothing linted, and a
  schema with an unknown dialect or a misshapen keyword value would stop
  lint quietly.
- It doesn't lint the documents `uri` references. Each document is linted
  on its own, as a file is in the CLI.
- `compile` doesn't lint. A compiled schema is an entry point and what it
  reaches, which isn't lint's unit, so it would report on schemas it
  doesn't use.
- The plugins are `options.plugins`, shaped like `.hyperjumprc`'s, and
  `lint/recommended` without them. It's loaded only when needed, so code
  that never lints never loads the rules.
- It returns plain `SchemaMessage`s (see
  [Validation API](../validation-api/README.md)) with `severity`
  (`"error"` if the rule made it fatal, else `"warn"`), the document's
  URI, and the rule's `url`. A built-in rule's `url` is its page on the
  site (`/json-schema/linting/rules/<rule>/`), set in its own meta, since
  `lintRule` is public and a custom rule's page is elsewhere. A document
  with problems has no tree, so its problems are returned, not thrown. A
  rule's message is specific, so it's kept. Rules still report with
  `file.message`; results are converted from `VFileMessage`s at the end.
- Rules don't run in the media type plugin's `parse`. A resolved document
  from a registry is cached per set of definitions and shared by sessions
  (see [Making sessions cheap](../registries/cheap-sessions.md)), so it
  would keep the first session's results. Lint is a separate pass over a
  resolved document, in a `VFile` with the session on
  `file.data.jsonSchemaSession`.
- No rule sets per dialect. A document can embed resources in other
  dialects, and rules already do nothing where their keywords aren't
  loaded (see [Rules](rules.md)), so `lint/recommended` works in every
  dialect.
