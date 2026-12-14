# Architecture

```text
text ─ fromJson ─▶ JSON AST ─ resolveSchema ─▶ Schema AST ─ (schema validation) ─▶ lower ─▶ kernel ─ optimize ─▶ kernel ─ fast / instrumented ─▶ closures
       (browser)                  (async)                                                  (async)                              (sync, lazy)
```

- A config is browser's, with the JSON Schema media types (which have the
  definitions) and a `SchemaRegistry`. A session is browser's `Hyperjump`
  made from a config, which asks the registry before retrieving anything.
  Schemas are retrieved, browsed, and compiled in a session (see
  [Sessions and registries](components/sessions/README.md)).
- Schemas are retrieved with browser's `browse`. The schema media type
  plugin (`application/schema+json`, `.schema.json`) parses with
  `fromJson` and resolves with `resolveSchema` (`jsonSchemaResolve` as a
  unified plugin). Any problem from either is fatal there: a
  `SchemaError` with all of them (see
  [Validation API](components/validation-api/README.md)).
- A JSON document (`application/json`, `.json`, the second media type,
  which replaces browser's JSON plugin) is a schema if its top-level
  `$schema` is a dialect the session has or can find, and JSON otherwise.
  A schema document has `anchors` and a JSON document doesn't, so each
  one's fragments are its own. Rejected: only `.schema.json` files and
  `application/schema+json` responses being schemas, with a workspace
  registry giving the CLI its `.json` schemas. Many projects don't use
  `.schema.json`.

## Code map

| Where | What |
| --- | --- |
| `src/json-schema.js` | `jsonSchemaConfig`; `src/media-types.js` makes the media types and their definitions; `src/definition-of.js` finds them |
| `src/operations/` | The operations and what they share (`call-session.js`, `schema-source.js`, `evaluators.js`). `validatorFor` and `annotatorFor` are in `validate-compiled.js` because they import the instrumented evaluator |
| `src/session.js` | What a session keeps for schemas, and `getDialect` |
| `src/annotation.js` | `annotation`, which reads an annotation by keyword name |
| `src/keyword.d.ts`, `src/dialect.d.ts`, `src/format.d.ts` | What a keyword, dialect, and format are |
| `src/schema/` | Text to schema AST: the media type plugin, `resolveSchema` and `jsonSchemaResolve`, schema validation, and the schema AST types |
| `src/kernel/` | Schema AST to results: the kernel (`kernel.d.ts`), `lower`, `optimize`, the evaluators (`fast.js` for plain values without plugins, `instrumented.js` for the rest), and `Validator`. See [the kernel spec](specs/kernel/README.md) |
| `src/kernel/optimizations/` | Optimization passes, one per file. `index.js` lists them in the order they run |
| `src/output/` | Output formats and validation errors |
| `src/registry/` | `SchemaRegistry`, indexing registries, and lookup from a session |
| `src/dialects/` | The built-in dialects, each with its tests and test suite runners, and `extendDialect` |
| `src/keywords/` | Keyword definitions, and `checks.js`, the value checks they share |
| `src/formats/` | Format definitions, and the lite and full format lists |
| `src/bundle/` | Bundling, and its tests |
| `src/lint/` | Lint rules (`rules/`), the recommended preset, and `lintRule`, which applies configuration comments |
| `src/validate/` | `jsonSchemaValidate`, the unified plugin that validates JSON files |
| `src/lint/test-linter.js` | The processor lint rule tests use, which resolves like the CLI |
| `test/test-suite.js` | Runs the JSON Schema Test Suite and the annotation test suite |
