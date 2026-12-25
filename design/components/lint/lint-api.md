# Linting from code

How `lint` (`src/operations/lint.js`) is used is in its `.d.ts`.

- It lints schemas and instances (see [Linting instances](instances.md)).
- It lints the whole document, like `bundle` (see
  [Mistakes aren't silent](../../principles/mistakes-arent-silent.md)).
  Rejected: rules that check one schema from an entry point, as
  `compile` lowers. A file of shared definitions would get almost nothing
  linted.
- A schema whose only errors are syntax errors the parser recovered from
  is linted, after the syntax errors, as a pipeline with
  `accept: "recovered"` does (see
  [Be tolerant of bad input](../../principles/tolerant-input.md)). It
  still can't be compiled. The `SchemaError` has the recovered document,
  in a property that isn't enumerable or in its `.d.ts`. A schema with
  other problems isn't linted.
- `compile` doesn't lint. A compiled schema is an entry point and what it
  reaches, which isn't lint's unit, so it would report on schemas it
  doesn't use.
- `lint/recommended` is imported only when no plugins are given, so code
  that never lints never loads the rules.
- A built-in rule's `url` is its page on the site, set in its own meta,
  since `lintRule` is public and a custom rule's page is elsewhere.
- Rules don't run in the media type plugin's `parse`. A resolved document
  from a registry is cached per set of definitions and shared by sessions
  (see [Making sessions cheap](../registries/README.md#making-sessions-cheap)), so it
  would keep the first session's results.
- No rule sets per dialect. A document can embed resources in other
  dialects, and rules already do nothing where their keywords aren't
  loaded (see [Rules](rules.md)), so `lint/recommended` works in every
  dialect.
