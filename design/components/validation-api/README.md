# Validation API (`src/operations/`)

The operations are functions that take a config (see
[The API as functions](../api/README.md)). The evaluators behind a
compiled schema are in `src/kernel/validator.js`, which isn't exported.

- `validate`, `validator`, `annotate`, and `annotator` take a config, a
  schema (a URI or a value), and options. `validator` and `annotator`
  compile once and fix the output format, plugins, and input. `compile`
  returns an opaque `CompiledSchema`, and `validatorFor` and
  `annotatorFor`, named for what they take, make the same functions from
  one, or from `restore`. Rejected: overloading `validator` with a
  `CompiledSchema`, which makes its types and first argument ambiguous.
- `validate` never builds an AST. `annotate` validates and returns the
  instance as an AST, so users never call both. `input` is `value`,
  `json` (text, with syntax errors in the output), or `node`, because a
  JSON string is also a valid instance. `annotate` with a node returns
  that node, so every input has the same result type.
- Without `output` or `plugins`, a value goes through the fast path.
  `validator` and `annotator` `import()` the instrumented evaluator only
  for output, plugins, annotating, or input other than a value, and pass
  it to each evaluation, so FLAG on values never loads it. Rejected:
  setting it on the compiled schema (`useInstrumented`), which every
  operation shares, so an evaluation before it's set throws.
  `validatorFor` and `annotatorFor` are synchronous, so they import it
  statically, in their own module (`validate-compiled.js`). The package is `"sideEffects": false`, or
  bundlers keep every module the index exports from (see
  [Bundle size](../../benchmarks/bundle-size.md)).
- A schema given as a value is added to the call's registry under a new
  `urn:uuid:` URI before the session is made, so the session's registry
  never changes. An `$id` the registry already has throws, even if
  identical. Nothing is cached. A boolean schema needs the call's
  `dialectUri`.
- Each call has its own session, from the config and the call's
  `registry` and `allowRetrieval` (`call-session.js`). So the CLI's
  bundle of a file reads its references again after resolving it (the
  file itself would be read again either way).
  Rejected: operations that also take a session (`Context`) to share what
  it retrieved: two ways to do one thing, and sharing a session past one
  unit of work is a mistake, since its documents go stale and it keeps
  everything it resolved. Rejected: operations taking only a session,
  which makes session lifetime every user's problem.
- FLAG output is a plain `boolean`, to avoid allocating. BASIC and
  DETAILED are `{ valid, errors }`. An output format is a value
  (`OutputFormat<R>`) passed as `output`, typed by its result. The new
  output format spec in progress should be supported eventually.
- Returned problems are plain data; thrown ones are `Error`s. Validation
  and syntax errors are returned as objects with `source`, `ruleId`, and
  `place` (validation errors add absolute keyword and instance
  locations; text input adds positions), without messages. Any syntax
  error makes the instance invalid, but it's validated as far as it
  parsed. Schema problems are collected and thrown in one `SchemaError`,
  each plain data (`SchemaMessage`) with a message, because only the
  resolver or keyword that found it can say what's wrong. `lint(uri)`
  returns the same type (see [Linting from code](../lint/lint-api.md)).
- `toVFileMessage` makes errors `VFileMessage`s where they're reported,
  with a generic message naming the absolute keyword location (a `file:`
  one relative to the working directory, see
  [Local paths in messages and output](../file-uris.md)), and the
  instance location only without a position. unified needs the
  conversion anyway: `file.message` makes a message that belongs to the
  file.
- Plain objects without messages made BASIC about 40% and DETAILED about
  55% faster on the test suite's invalid instances than `VFileMessage`s.
  An `Error` costs about 0.25µs even without a stack trace, and messages
  took time to build.

## Rejected

- Instance forms as separate functions (`validateJson`, `jsonValidator`,
  …, twelve names), or as methods on the returned function
  (`check.json(text)`), which leaves one-off calls without them. Splitting
  saves little in a bundle, because the JSON parser is loaded for schemas
  anyway.
- Output formats registered by name on the config. Every registered
  format stays in a bundle, and a custom one needs declaration merging
  for its type.
- For a value schema without `$id`: a counter
  (`urn:hyperjump:anonymous-1`), which repeats between processes; one
  fixed URN, which can't tell schemas apart; requiring `$id`, which
  lengthens the simple path.
- For a value whose `$id` a registry has: allowing identical ones, as a
  session does (see [Schema AST](../../specs/schema-ast.md)), or the value
  replacing the registry's schema, the override the session rule
  prevents.
- Caching compiled values by object, which a caller can change (why a
  registry serializes values as JSON, see
  [Registries](../registries/README.md)), or by JSON text, a stringify
  per call. Any cache would also need keying by registry, because
  references can find different schemas in another.
- `compile`, `bundle`, and `lint` as session methods too. There's one way
  to do each operation, and a session is a value, with functions of it
  (`browse`, `getDialect`, `annotation`).

## Known limitations

- The shortcuts (`validate(config, uri, ...)` and the others) compile the
  schema every time.

## Contents

- [Annotations](annotations.md)
