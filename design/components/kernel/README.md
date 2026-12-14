# Compile and evaluate (`src/kernel/`)

How the kernel ([spec](../../specs/kernel/README.md)) is implemented.
Exact error locations and extensibility (user keywords and plugins run
arbitrary code) can't be traded away for speed.

There are two phases:

1. **Lower** (async, once per compiled schema, `lower.js`). Walk the
   schemas from the entry URI in one pass, following references as it
   reaches them (see [Referenced schemas](../referenced-schemas.md)).
   The result is a `Kernel`: handles (canonical URIs) to schemas, and
   every resource's dynamic anchors. Schemas refer to each other by
   handle, so cycles are fine. They're lowered one at a time, in the
   order found, so what's compiled and what fails is deterministic.
   - A schema is read through targets with browser's step functions and
     `reference: "manual"`, as it's written. Nothing makes a target from
     a node. `lowerKeywords`, which lint shares, is async because a
     reference is followed where a shape applies a schema. A keyword's
     `lower` isn't. Lint gives it nodes for a schema not in a document
     ([Lowering for lint](../../specs/kernel/lowering-for-lint.md)).
   - A keyword whose shape is data is read from its node, without a
     step. Most are, and stepping made lowering much slower.
   - A resource's dynamic anchors are queued too, because evaluation
     can't retrieve anything when it enters the resource.
   - What a schema document's references find is loaded ahead
     (`src/load-ahead.js`) at `low` priority, so documents are retrieved
     in parallel. Browser shares a document being retrieved and raises
     its priority, so what's compiled and what fails doesn't change. It's
     a little slower for schemas in a registry.
     - `toSchema: false` references aren't loaded ahead: compiling never
       follows one. References are read from nodes by `href`, because
       `jrefFindAll` was slower.
     - A failure loading ahead is ignored, so it's the same error only
       if compiling follows the reference.
     - Compiling waits for everything it loaded ahead, even a slow
       reference nothing applies. Rejected: returning without waiting.
       Browse takes no `signal`, so what it retrieves would outlive it
       and show in its traces.
   - Rejected: `jrefVisit` to find every schema, then lowering. A visitor
     gets a schema before its references are followed, and values were
     read twice.
   - Rejected: making a target for each subschema from its node.
   - Rejected: lowering what it can, retrieving what's missing, and
     repeating. Schemas with references were lowered twice with a
     placeholder, and compiling had to track much more.
   - Rejected: finding references by keyword shapes when a schema is
     found. Fastest measured, but each value was read twice.
   - Rejected: lowering each schema as soon as it's found and assembling
     afterwards. Promises for every schema made compiling slower.
   - A resource reached in two documents has to be identical in both, or
     it's a `duplicate-id` problem, because a handle names one schema.
     Schemas are queued by node, so both copies' references are followed
     and compared, and the result doesn't depend on which came first.
   - References that lead back to one already followed are
     `ERR_REFERENCE_CYCLE`, with the `chain`.
   - Schemas that apply each other to the same instance, back to the
     first, are `ERR_SCHEMA_APPLIES_ITSELF`, with the `chain`
     (`src/kernel/self-application.js`). `{ "$ref": "#" }` never ends,
     and overflowed the stack without saying which schema.
     - Only what's applied every time counts: what `all`, `one`, and
       `not` apply, the first of an `any`, and the first condition of
       `cases`. A schema that applies itself only for some instances
       compiles, because it validates the others. The
       `schema-applies-itself` lint rule reports those.
     - What `dynamicApply` and `opaque` apply isn't known when compiling.
       Where evaluation is in a `try` already, running out of stack is
       `ERR_EVALUATION_TOO_DEEP`, which can't say which (a value can be
       too deep too). `fast` without a dynamic scope has no `try`, which
       cost FLAG 1–2%, so it throws the `RangeError`.
     - Rejected: only a lint rule. The schema can't validate anything, so
       there's nothing for tolerant input to keep working.
     - It's checked when compiling, not when restoring.
2. **Build evaluators** (sync, lazy). The kernel is optimized for what an
   evaluation can observe (see [Optimizations](optimizations/README.md))
   and turned into closures, cached on the compiled schema (`Validator`,
   not exported). Rejected: a bytecode interpreter. Bytecode and closures
   were within about 10% of each other, and neither won consistently.
   - Rejected: generated code (`new Function`, a function per schema).
     It took 0.4–0.7 times as long warm, but its first use took 1.11
     times as long by geometric mean on `jsonschema-benchmark`'s 57
     schemas, because V8 optimizes each generated function on its own,
     and it needs `unsafe-eval` in a content security policy.
   - Rejected: building each schema's closures on its first call,
     through a stub written over wherever the schema is held. It's
     faster for one instance of a large schema, but first use was 1.00
     by geometric mean on the 57 schemas: building is about a tenth of
     `compile`, and the first pass reaches most of what's reached at all.
     Rebuilding at calls 2, 4, 8, … instead of replacing stubs made each
     build's first instances slower, and made new `KeywordInfo`s, which
     plugins can expect to stay the same.
   - `validator`, `validatorFor`, `annotator`, and `annotatorFor` build
     every evaluator their options can use up front
     (`Validator.prepare`), including the output format plugin's.
     Building the flag evaluator was a median of 76 percent of a first
     pass over a corpus. Moving it doesn't change compiling and the first
     pass together (24.5 and 24.9 ms by geometric mean on 36 schemas).
     `compile` and methods that take options per call build each
     evaluator when first needed, because they don't know which will be.
     Rejected: building the format plugin's evaluator on the first
     invalid instance. It only helped one-off validations of valid
     instances.

The kernel is JSON, so a compiled schema can be serialized (`serialize`
and `restore`), before any optimization, with `kernel: 1`. `restore`
rejects another version, and what looks truncated or not from
`serialize`. Rejected: checking the expressions, or a schema for the
format. A serialized kernel is a build output, like code, and checking
would slow down restoring, which is what it's for.

A compiled schema is its kernel and the definitions it uses
(`KernelDefinitions`, `src/kernel/definitions.js`), collected from the
config when compiling or restoring, so a missing one fails there. The
evaluators never read the config. Lint treats an asserting format the
config doesn't have as unknown. Rejected: giving the evaluators the
config. A compiled schema would depend on a whole client, with its URI
scheme plugins and HTTP cache, for two lookups, and compiling wouldn't
check escape hatches' `evaluate`.

`file:` URIs are serialized relative to the entry's document
(`src/kernel/kernel-uris.js`), so a kernel can be restored on another
machine and the entry renamed. `restore`'s `uri` resolves them. Without
it they stay relative, which works, because handles are only compared.
The version didn't change, because no operation's meaning did. Rejected:
relative to the working directory, like messages. A deployed application
often runs from another one.

JSON text (`input: "json"`) is parsed with browser's error-tolerant
`fromJson`, and the AST is evaluated. Parsing costs more than evaluating
in every mode (about 2–2.5 ms of every run of the v1 suite). Validating
while parsing is a possible optimization later. The two phases don't
rule it out.

## Known limitations

- A schema nested between 600 and 800 levels deep (600 compiles, 800
  doesn't) runs out of call stack while it's
  resolved or its evaluators are built: a `RangeError` that doesn't say
  which schema. (JSON text past 1,000 levels is a `SchemaError` from the
  parser.) Real schemas aren't that deep. Rejected: an error that says
  why. Evaluators are built when first used, so it needs a `try` around
  every evaluation, which `fast` leaves out for speed.

## Contents

- [Evaluators](evaluators.md)
- [Optimizations](optimizations/README.md)
- [Evaluation state](evaluation-state.md): marks and the dynamic scope
- [Plugins](plugins.md)
- [Output formats](output-formats.md)
- [Implication and exclusion](implies.md)

What a keyword does when it lowers is in [`lower`](../../specs/keyword/lower.md).
