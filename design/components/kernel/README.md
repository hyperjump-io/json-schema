# Compile and evaluate (`src/kernel/`)

How the kernel ([spec](../../specs/kernel/README.md)) is implemented.
Exact error locations and extensibility (user keywords and plugins run
arbitrary code) can't be traded away for speed.

1. **Lower** (async, once per compiled schema, `lower.js`; see
   [Referenced schemas](../referenced-schemas.md)). How it works is in
   `lower.js`'s and `load-ahead.js`'s comments.
   - `lowerKeywords`, which lint shares, is async because a reference is
     followed where a shape applies a schema. A keyword's `lower` isn't
     (see [Lowering for lint](../../specs/kernel/lowering-for-lint.md)).
   - A keyword whose value is data is read from its node, because
     stepping through it made lowering much slower.
   - Loading ahead is a little slower for schemas in a registry.
     References are read from nodes by `href`, because `jrefFindAll` was
     slower. Rejected: returning without waiting for what was loaded
     ahead. Browse takes no `signal`, so what it retrieves would outlive
     it and show in its traces.
   - Rejected: finding references by keyword shapes when a schema is
     found. Fastest measured, but each value was read twice.
   - `ERR_SCHEMA_APPLIES_ITSELF` (`src/kernel/self-application.js`):
     `{ "$ref": "#" }` never ends, and overflowed the stack without
     saying which schema.
     - A schema that applies itself only for some instances compiles,
       because it validates the others. The `schema-applies-itself` lint
       rule reports those.
     - What `dynamicApply` and `opaque` apply isn't known when compiling,
       so running out of stack then is `src/kernel/too-deep.js`'s.
       `static-dynamic-scope` gives up if what it resolves always
       applies itself, so that's still true after it.
     - Rejected: only a lint rule. The schema can't validate anything, so
       there's nothing for tolerant input to keep working.
     - It's checked when compiling, not when restoring.
2. **Build evaluators** (sync, lazy). The kernel is optimized for what an
   evaluation can observe (see [Optimizations](optimizations/README.md))
   and turned into closures. Rejected: a bytecode interpreter. Bytecode
   and closures were within about 10% of each other, and neither won
   consistently.
   - Rejected: generated code (`new Function`, a function per schema).
     It took 0.4–0.7 times as long warm, but its first use took 1.11
     times as long by geometric mean on `jsonschema-benchmark`'s 57
     schemas, because V8 optimizes each generated function on its own,
     and it needs `unsafe-eval` in a content security policy.
   - Rejected: building each schema's closures on its first call,
     through a stub written over wherever the schema is held. First use
     was 1.00 by geometric mean on the 57 schemas: building is about a
     tenth of `compile`, and the first pass reaches most of what's
     reached at all. Rebuilding at calls 2, 4, 8, … instead of replacing
     stubs made each build's first instances slower, and made new
     `KeywordInfo`s, which plugins can expect to stay the same.
   - `validator`, `validatorFor`, `annotator`, and `annotatorFor` build
     every evaluator their options can use up front
     (`Validator.prepare`). Building the flag evaluator was a median of
     76 percent of a first pass, and moving it doesn't change compiling
     and the first pass together. `compile` and methods that take
     options per call build each evaluator when first needed, because
     they don't know which will be. Rejected: building the format
     plugin's evaluator on the first invalid instance. It only helped
     one-off validations of valid instances.

`restore` rejects text that isn't JSON (like a truncated file), a kernel
version other than `kernel: 1`, and what doesn't look like it's from
`serialize`. Rejected: checking the expressions, or a schema for the
format. A serialized kernel is a build output, like code, and checking
would slow down restoring, which is what it's for.

The evaluators never read the config (see
[Pass values, not what provides them](../../principles/pass-values.md)).
Given the config, compiling also wouldn't check escape hatches'
`evaluate`.

Making a serialized kernel's `file:` URIs relative
(`src/kernel/kernel-uris.js`) didn't change the kernel version, because
no operation's meaning did. They stay relative when it's restored, because
handles are only compared. Rejected:

- Relative to the working directory, like messages. A deployed application
  often runs from another one.
- An option for `restore` that says where the schema's file is now. It only
  changed what locations say, and the application knows which schema it
  restored.

Parsing JSON text (`input: "json"`) costs more than evaluating in every
mode. Validating while parsing is a possible optimization later. The two
phases don't rule it out.

## Known limitations

- A schema nested between 600 and 800 levels deep (600 compiles, 800
  doesn't) runs out of call stack while it's resolved or its evaluators
  are built: a `RangeError` that doesn't say which schema. (JSON text
  past 1,000 levels is a `SchemaError` from the parser.) Real schemas
  aren't that deep. Rejected: an error that says why. Evaluators are
  built when first used, so it needs a `try` around every evaluation,
  which `fast` leaves out for speed.
