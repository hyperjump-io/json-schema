# Compile and evaluate (`src/kernel/`)

Keywords lower to the kernel, a small language of operations that the
optimizer, the output formats, and lint understand. [the kernel spec](../../specs/kernel/README.md)
specifies it: the operations, the normal form, what the optimizer may do,
and what every keyword lowers to. This section is about how it's
implemented. Requirements: fast on plain JS values, exact error locations,
and extensibility (user keywords and plugins can run arbitrary code) can't
be traded away for speed.

There are two phases:

1. **Lower** (async, once per compiled schema, `lower.js`). Walk the
   schemas from the entry URI, in one pass, following references as it
   reaches them (see [Referenced schemas](../referenced-schemas.md)). Each
   keyword's value is parsed by its shape, with the schemas in it
   compiled, and given to its `lower` with the siblings it declares. The
   result is a `Kernel`: a table of handles (canonical URIs) to a boolean
   or the schema's keyword groups, and the dynamic anchors of every
   resource. Schemas refer to each other by handle, so cycles are fine.
   Expressions are in the normal form (`normalize.js`). Schemas are
   lowered one at a time, in the order they're found, so what's compiled
   and what fails is the same every time.
   - A schema is read through targets, a step at a time, with browser's
     step functions (`jrefStep`, `jrefArrayIter`, `jrefObjectEntries`) and
     `reference: "manual"`, so it's read as it's written. Parsing a
     keyword's value by its shape is recursion that decides what to step
     into and builds a result from what comes back, which is what the
     step functions are for. Every schema and reference it reaches is a
     target, so a subschema is queued as one, a reference is followed
     from one, and nothing makes a target from a node.
   - A reference is followed where a shape says a schema is applied,
     with `browse` from the reference's target. So parsing waits, and
     `lowerKeywords`, which lint shares, is asynchronous. A keyword's
     `lower` isn't.
   - A keyword whose shape is data has no schemas or references in its
     value, so it's read from its node, without a step or a wait. Most
     keywords are, and stepping to each of their values made lowering
     much slower.
   - `lowerKeywords` reads a schema the way its inputs say (`Reader`):
     as targets, or as nodes, for a schema that isn't in a document (see
     [Lowering for lint](../../specs/kernel/lowering-for-lint.md)).
   - The schemas with a resource's dynamic anchors are queued too, each
     found by its location from the document it's in. Evaluation might
     need them whenever it enters the resource, and nothing can be
     retrieved then.
   - What each document's references find is loaded ahead
     (`src/load-ahead.js`), so documents are retrieved at the same time.
     A reference that isn't to a schema (`toSchema: false` in the
     [schema AST](../../specs/schema-ast.md)) isn't loaded ahead, because
     compiling never follows one. Lint finds what it refers to one at a
     time. Only a schema document's references are loaded ahead. What a
     reference finds in a document that isn't a schema is retrieved when
     the reference is followed.
     When a document is first reached, the documents its references
     find, and the ones theirs find, are browsed at `low` priority. A
     reference is still followed when it's reached, and waits for it.
     Browser shares a document that's being retrieved and raises it to
     the priority of what's waiting, so what's compiled and what fails
     doesn't change. References to slow servers are retrieved at the
     same time instead of one after another. It's a little slower for
     schemas that are in a registry, where nothing is gained.
     - The references are read from the nodes, with their `href`, and
       browsed from the document they're in. No target is made from a
       node. Finding them with `jrefFindAll` made compiling slower.
     - A document is loaded once, and one the document contains isn't
       loaded, because a reference finds it there.
     - It retrieves what isn't compiled, like references in `$defs` that
       nothing applies. A failure there is ignored, so it's only an error
       if compiling follows the reference, and it's the same error then.
     - Compiling returns when everything it loaded ahead is done, even
       what it didn't need. A session is made for each operation, and
       browse takes no `signal`, so what's still loading when it returns
       would go on for nothing, and be in its traces after it's done. It
       means a reference nothing applies, to a server that's slow to
       answer, makes compiling wait for it.
     - Rejected: compiling returning without waiting. It's as fast as
       possible, but what it retrieves outlives it.
   - Rejected: browsing from the schema with `jrefVisit` to find every
     schema it applies, and lowering them afterwards. A visitor gets a
     schema before its references are followed, so it can't lower it, and
     a schema's values were read twice, once to browse and once to lower.
   - Rejected: walking the nodes and following each reference with `browse`,
     with a target made for each subschema from its node. Nothing should
     make a target from a node it has.
   - Rejected: lowering every schema it can with what's been retrieved,
     then retrieving what the rest need at the same time, and lowering
     those again, until nothing is missing. It retrieved in parallel, but
     a schema with a reference was lowered
     twice, with a placeholder for what wasn't there yet, and compiling
     kept what was needed, what was being retrieved, and which document
     each schema came from.
   - Rejected: finding a schema's references by its keywords' shapes when
     the schema is found, following them then, and waiting for them when
     it's lowered. It was the fastest measured and parallel, but a
     keyword's value was read twice, once for its references and once to
     lower it.
   - Rejected: one pass with every schema lowered as soon as it's found
     and the kernel put together afterwards in a fixed order. It retrieved
     in parallel, but it made promises for every schema, and a whole
     compile was slower.
   - A handle names one schema, so a kernel can only have one resource for
     a URI. A resource that's reached in two documents has to be identical
     in both, or it's a `duplicate-id` problem. Schemas are queued by node,
     not by handle, so a resource that's in two documents has its
     references followed from each, and what they find is compared too.
     What's compiled doesn't depend on which document was reached first.
   - A reference is followed from its own target. A reference to a
     schema that's a reference itself, like a draft-07
     `$ref`, finds what that one finds, looked for from the document it's
     in. References that lead back to one already followed are an error
     whose `cause.code` is `ERR_REFERENCE_CYCLE`, with the `chain`.
   - Schemas that apply each other to the same instance, back to the
     first, are an error whose `cause.code` is
     `ERR_SCHEMA_APPLIES_ITSELF`, with the `chain`
     (`src/kernel/self-application.js`). From 2019-09, `$ref` is a keyword
     that applies a schema to the same instance, so `{ "$ref": "#" }` is a
     schema, and evaluating it never ends. Compiled, it overflowed the
     stack on every instance, with nothing that said which schema.
     - Only what's applied whenever the schema is evaluated counts:
       everything `all`, `one`, and `not` apply, the first of an `any`,
       and the first condition of `cases`. A schema that applies itself
       only for some instances, like in `then` or in `anyOf` after a
       schema that can pass, compiles, because it validates the others.
       The `schema-applies-itself` lint rule reports those too.
     - What `dynamicApply` and `opaque` apply isn't known when compiling.
       Where an evaluation is in a `try` already, a stack that runs out
       is an error that says why, with the `cause.code`
       `ERR_EVALUATION_TOO_DEEP`. It can't say which of the two it was:
       a value can be nested deeper than the stack too. `fast`'s
       evaluator for a kernel without a dynamic scope has no `try`, and
       one there made FLAG take 1.01–1.02 times as long, so it throws the
       `RangeError` as it is.
     - Rejected: only a lint rule. The schema can't validate anything, so
       there's nothing for tolerant input to keep working.
     - It's checked when compiling, not when a compiled schema is
       restored, which was compiled already.
2. **Build evaluators** (sync, lazy). The kernel is optimized for what an
   evaluation can observe (see [Optimizations](optimizations/README.md)) and turned into closures.
   Each evaluator is built the first time it's needed and cached on the
   compiled schema (`Validator`, which isn't exported). No `eval`. Bytecode run by one interpreter loop was tried
   instead of closures and wasn't faster (see
   [the benchmarks](../../benchmarks/README.md)). Generated code was 0.4–0.7
   times as long warm, but slower to start, and isn't allowed by a content
   security policy without `unsafe-eval`. Building each schema's closures
   on its first call made one instance of a large schema faster to start,
   but not a corpus (see
   [Generating code, and building lazily](../../benchmarks/code-generation.md)).
   - A function from `validator`, `validatorFor`, `annotator`, or
     `annotatorFor` builds every evaluator its options can use when it's
     made (`Validator.prepare`), not on its first call. Building the flag
     evaluator was most of the first call: a median of 76
     percent of a first pass over a corpus, and up to 95 (see
     [Building the flag evaluator first](../../benchmarks/flag-evaluator-first.md)).
     With an output format, that includes the evaluator for the format's
     plugin, which only runs if an instance is invalid. It's built once
     per compiled schema, not per evaluation, so building it later only
     saves anything if no instance is ever invalid, such as one call of
     `validate` on a valid instance. Otherwise it moves the cost to the
     first invalid instance. The format is called once when the function
     is made, to see whether its plugin has an `annotation` hook.
     `compile` doesn't build any, because it doesn't know which will be
     needed, and neither do `Validator`'s methods that take options on
     each call. Those build each evaluator the first time it's needed.
     Rejected: building the format plugin's evaluator on the first
     invalid instance. That's how it was at first, because whether it's
     needed depends on whether an instance is valid. But it only helped
     one-off validations of valid instances.

The kernel is JSON, so a compiled schema can be serialized
(`serialize` and `restore`). Restoration copies the serialized kernel
so subsequent changes to it don't affect the restored schema or its
lazily initialized evaluators. It's serialized as
lowered, before any optimization. It has `kernel: 1`, and
`restore` rejects any other version. It also rejects one without a `uri`
that's one of its `schemas`, or without `resources`, which is what a
truncated file or one that isn't from `serialize` looks like. It doesn't
check the expressions. A serialized kernel is a build output, like code,
and checking every expression would slow down restoring, which is what
it's for. Rejected: a schema for the kernel format.

A compiled schema is its kernel and the definitions the kernel uses
(`KernelDefinitions`, collected in `src/kernel/definitions.js`): each group's keyword, which plugins see,
the formats that assert, and the keywords of escape hatches, for their
`evaluate`. Compiling and restoring collect them from the config's
definitions, so a definition that's missing fails there, not on the first
evaluation. The evaluators and `Validator` only read the kernel's
definitions, never the config. Lint's evaluator collects the ones the
config's definitions have, and
treats an asserting format without one as unknown. Rejected: giving the
evaluators the config to look definitions up in. A compiled schema would
depend on a whole client, with its URI scheme plugins and HTTP cache, for
two lookups, and compiling wouldn't check escape hatches' `evaluate`.

A kernel for a schema in a file is serialized with its `file:` URIs
relative to the entry's document (`src/kernel/kernel-uris.js`), so it
doesn't say where the files are and can be restored on another machine. A
URI in the entry's own document is only its fragment (`#/properties/a`),
so the document can be renamed too, and another file is a relative path
(`common/address.json#/type`). `restore(config, serialized, { uri })`
resolves them against where the entry is now. Without `uri`, they stay
relative, which still works as handles, because handles are only
compared. Other URIs are absolute. It didn't change the version, because
an operation's meaning didn't change, and an older kernel with absolute
URIs restores as it is. Rejected: relative to the working directory, like
messages, which would only restore from the same working directory, and a
deployed application often runs from another.

JSON text (`input: "json"`) is parsed with browser's error-tolerant
`fromJson`, and then the AST is evaluated. Validating while parsing is a possible
optimization later. The two phases don't rule it out.

## Known limitations

- A schema nested a few hundred levels deep runs out of call stack while
  it's resolved or its evaluators are built. In a new process,
  `{ "items": { "items": … } }` compiled 600 levels deep and not 800, as
  JSON text or a value. That's a `RangeError` that doesn't say which
  schema. JSON text deeper than 1,000 levels is a `SchemaError` from
  browser's parser instead. Real schemas aren't that deep, and the error
  can be caught. Rejected: turning it into an error that says why.
  Resolving could catch it, but evaluators are built the first time
  they're used, so catching it there needs a `try` around every
  evaluation. `fast` leaves one out for speed, and throws a `RangeError`
  while evaluating as it is, too (see **Lower** above).

## Contents

- [Evaluators](evaluators.md)
- [Optimizations](optimizations/README.md)
- [Evaluation state](evaluation-state.md): marks and the dynamic scope
- [Plugins](plugins.md)
- [Output formats](output-formats.md)

What a keyword does when it lowers is in [`lower`](../../specs/keyword/lower.md).
