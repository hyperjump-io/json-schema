# Public API

Part of [The API as functions](README.md).

A third party writes an operation the way we do, so what it can build is
what's public.

## Decided

- Everything but the lint rules and the helpers for writing them is in the
  main entry point, including the dialects and `fullFormats`. Rejected: an
  entry point for each dialect. A bundle leaves out the dialects it doesn't
  use either way, because the package has no side effects. In Node.js,
  importing the library with one dialect went from about 100 ms to 120 ms,
  because it loads all six.
- The lint rules keep entry points of their own. `lint` has helpers with
  general names, like `selects`, that only rules need. In Node.js,
  importing `lint/recommended` loads nearly every rule, which validating
  doesn't need, and `lint/rules/*` loads only one.
- A tool follows a reference with
  `browse(session, uri, { referencedFrom })` (see
  [Sessions](../../../website/extending/sessions.md#following-references)).
  Compiling and linting follow references this way, and bundling
  doesn't (see [Referenced schemas](../referenced-schemas.md)).
- There's no `lower` function: `serialize(await compile(config, uri))`
  is the lowered kernel as JSON text, which a tool can parse. Optimized
  kernels are never returned. Tools need the lowered one: provenance
  needs operations that haven't been combined or inlined, a type
  generator needs a reference to stay a reference, and an optimized
  kernel changes whenever the passes do.
- Optimization passes and evaluators stay internal. Public passes would
  make their order and invariants an API, and they changed a lot in
  2026-10. They're reconsidered when someone needs them, like a
  standalone validator generator. `restore` runs a kernel.
- `serialize` returns JSON text and `restore` takes it, because they're
  for saving a compiled schema and loading it. Text also can't share
  objects with the kernel, so nothing is copied to protect it. Rejected:
  - A JSON value, which made every caller stringify and parse. It let
    `restore` take a JSON module (`with { type: "json" }`) or part of a
    larger JSON document, which now have to be stringified.
  - `restore` taking either, which is two ways to do the same thing.
- A string given to an operation as a schema is a URI. JSON text is a
  `TypeError` that says so, because retrieving it failed with an error
  about a file or `allowRetrieval`. Only text that starts like an object
  is recognized: `true` is a relative URI, and a file can be named
  `{id}.json`. Rejected: reading the text as a schema, which gives a
  string two meanings, and a registry already takes text.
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
