# Public API

Part of [The API as functions](README.md).

A third party writes an operation the way we do, so what it can build is
what's public.

## Already public

These stay public, because something users write depends on them.

| What | What it's for |
| --- | --- |
| Keyword definitions: the `check`, `resolve`, `lower`, and `evaluate` hooks and their contexts | Custom keywords |
| Kernel expressions, the `Kernel` format (versioned with `kernel: 1`), and the helpers `subexpressions`, `mapSubexpressions`, `hasOp`, and `readsMarks` | Custom keywords lower to expressions, lint rules read them, and `serialize` returns a `Kernel` |
| `EvaluationPlugin` | Custom output formats, and anything that watches evaluation, like coverage |
| Schema AST types, `jsonSchemaConfig`, `isSchemaNode`, `isSchemaDocument`, `resolveSchema`, `jsonSchemaResolve`, `jsonSchemaValidate` | Editors and the language server, schemas in other formats, like YAML |
| The lint toolkit (`./lint`) | Lint rules |
| Session browsing: `browse`, `getDialect`, `annotation` | Any operation that walks schemas |

## Decided

- `browse(session, uri, { referencedFrom })` follows a reference (see
  [Sessions](../../../website/extending/sessions.md#following-references)).
  `referencedFrom` is a target, as is what `browse` returns, so references
  in it are followed in turn. Embedded resources are only found that way,
  so a docs generator or bundler that follows `$ref` itself gets them
  wrong. Compiling and linting follow references this way, and bundling
  doesn't (see [Referenced schemas](../referenced-schemas.md)).
- `browse` is browser's, exported as it is, with `isSchemaNode` and
  `isSchemaDocument`, because what it finds might not be a schema. A
  document as it's written is `browse` with `reference: "manual"`.
- There's no `lower` function: `serialize(await compile(config, uri))` is
  the lowered kernel. Optimized kernels are never returned. Tools need the
  lowered one: provenance needs operations that haven't been combined or
  inlined, a type generator needs a reference to stay a reference, and an
  optimized kernel changes whenever the passes do.
- Optimization passes and evaluators stay internal. Public passes would
  make their order and invariants an API, and they changed a lot in
  2026-10. They're reconsidered when someone needs them, like a
  standalone validator generator. `restore` runs a kernel.
- The bundler's parts are left for bundling OpenAPI in
  `@hyperjump/openapi`, which needs a different layout
  (`components/schemas`).

## For other packages

What [`@hyperjump/openapi`](https://github.com/hyperjump-io/openapi/blob/main/design/README.md)
builds on, as would a package for another format with schemas in it.

| What | What it's for |
| --- | --- |
| `resolveSchemaAt` | Resolving a node as a schema in a document another resolver made, like a Schema Object |
| `defaultDialectFor` | A media type plugin finding `defaultDialects`' dialect for a document's URL |
| `toId`, `resolveId`, `iriProblem`, `noUrl`, and `Id` | A document's URI kept the way resources are, and messages about one that isn't valid |
| `propertyAlternatives` in `./lint` | Rules about which properties an object has to have |
| `toSchema: false` on a `jref-reference` node | A reference of the format's own, which isn't to a schema, like a Reference Object to a Parameter (see the [schema AST](../../specs/schema-ast.md)) |
| Each dialect's `keywords` and `formats` | A dialect that uses the built-in keywords, like `draft04Dialect.keywords.maximum` |

- Keyword and format modules aren't exported. A dialect takes a built-in
  keyword from the built-in dialect that has it, which says where it
  comes from. Rejected: `./keywords/*` and `./formats/*`, which make every
  file an API.
- The keyword helpers (`annotationKeyword`, the checks) aren't exported.
  They're a few lines, and a package that needs them has its own.
- The JSON-or-schema plugin reads a top-level `openapi` and hands the
  document to the session's `application/openapi+json` plugin (see
  [OpenAPI documents](https://github.com/hyperjump-io/openapi/blob/main/design/components/documents.md)).
  It only names a media type, so it doesn't depend on the package.
  Rejected: a `.json` plugin in `@hyperjump/openapi` that wraps this one,
  which needs this one exported and a rule for which `.json` plugin a
  config has.
