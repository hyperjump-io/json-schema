# Architecture

```text
text ─ fromJson ─▶ JSON AST ─ resolveSchema ─▶ Schema AST ─ (schema validation) ─▶ lower ─▶ kernel ─ optimize ─▶ kernel ─ fast / instrumented ─▶ closures
       (browser)                  (async)                                                  (async)                              (sync, lazy)
```

- A session is browser's `Hyperjump` made from a config, which asks the
  registry before retrieving anything (see
  [Sessions and registries](components/sessions/README.md)).
- Any problem from parsing or resolving a schema is fatal there: a
  `SchemaError` with all of them (see
  [Validation API](components/validation-api/README.md)).
- A JSON document (`application/json`, which replaces browser's JSON
  plugin) is a schema if its top-level `$schema` is a dialect the session
  has or can find, and JSON otherwise. A schema document has `anchors` and
  a JSON document doesn't, so each one's fragments are its own. Rejected:
  only `.schema.json` files and `application/schema+json` responses being
  schemas, with a workspace registry giving the CLI its `.json` schemas.
  Many projects don't use `.schema.json`.

## Code map

| Where | What |
| --- | --- |
| `src/json-schema.js` | `jsonSchemaConfig`; `src/media-types.js` makes the media types and their definitions; `src/definition-of.js` finds them |
| `src/operations/` | The operations and what they share (`call-session.js`, `document-source.d.ts`, `evaluators.js`) |
| `src/session.js` | What a session keeps for schemas, and `getDialect` |
| `src/schema/` | Text to schema AST: the media type plugin, `resolveSchema` and `jsonSchemaResolve`, schema validation, and the schema AST types |
| `src/kernel/` | Schema AST to results: the kernel (`kernel.d.ts`), `lower`, `optimize`, the evaluators (`fast.js` for plain values without plugins, `instrumented.js` for the rest), and `Validator`. See [the kernel spec](specs/kernel/README.md) |
| `src/kernel/optimizations/` | Optimization passes |
| `src/registry/` | `SchemaRegistry`, indexing registries, and lookup from a session |
| `src/dialects/` | The built-in dialects, each with its tests and test suite runners, and `extendDialect` |
| `src/keywords/` | Keyword definitions, and `checks.js`, the value checks they share |
| `src/lint/` | Lint rules (`rules/`), the recommended preset, and `lintRule`, which applies configuration comments |
| `src/lint/test-linter.js` | The processor lint rule tests use, which resolves like the CLI |
| `test/test-suite.js` | Runs the JSON Schema Test Suite and the annotation test suite |

## Validating JSON files (`src/validate/`)

`jsonSchemaValidate` is how the CLI validates instances, and how other
unified tools can.

- It takes a `CompiledSchema`, not a schema URI. Compiling is the caller's
  business: which session, registries, and `allowRetrieval`, and whether a
  validator is shared between files.

## The CLI

The `hyperjump` CLI is its own package and repository,
[`@hyperjump/cli`](https://github.com/hyperjump-io/cli) (`../cli`), with
its own [design docs](https://github.com/hyperjump-io/cli/blob/main/design/README.md).
It's separate so the libraries don't depend on `unified-args` and the
engine, and it uses only this package's public API.
