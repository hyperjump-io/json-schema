# Annotations

- `annotation(config, node, keyword, dialectUri)` (`src/annotation.js`)
  takes a config, not a session (see
  [JSON Schema as a media type](../api/json-schema-media-type.md#annotation)).
  Rejected: taking a session, which would have to be the one that built
  the dialect, and an operation's session is its own, so a new one never
  has it. The result doesn't carry a bound `annotation` (see
  [Results are plain data](../../principles/plain-data.md)).
- Without `dialectUri`, a name is looked up in every dialect in the
  config, and it throws unless it's the same keyword in all of them. A
  name that some have and others don't is as ambiguous as one that two
  define differently. Of the built-in annotation keywords, only `format`
  is defined differently, but `deprecated`, for example, isn't in draft-07.
  A name none of them has is an unknown keyword. Rejected:
  - v1 as the default dialect. A config without v1 always needed the
    parameter, even for `title`.
  - Returning the values of every keyword with the name, or giving every
    dialect the same `format` keyword. A value's meaning can depend on the
    keyword: `hostname`, for example, isn't the same format in every dialect, so a
    caller given `hostname` wouldn't know what it means (see
    [Formats](../formats.md)).
- A dialect a meta-schema defines is built in the session that uses it, so
  `annotation` can't look names up in it. Its vocabularies are in the
  config, though, so a name that's a different keyword in one of them
  throws too, instead of being read as an unknown keyword that isn't there.
- There's no `annotatedWith`: unist utilities find annotated nodes.
  Annotations don't record their schema location; the new output format
  spec's flat list would.
- Annotations stay plain data on each node, attached when evaluation
  ends, so they work with the unified ecosystem. Attaching is most of the
  cost beyond evaluating (about 0.21 ms for `tsconfig`'s 3,433
  annotations, against 0.07 ms to record them), but storing ids to index
  later would leave them off the nodes (see
  [Results are plain data](../../principles/plain-data.md)).
- In a broken (error-tolerant) tree, `required` counts a property with a
  missing value as present, so the syntax error is its only error.
- The language server's extra information (schema locations, evaluated
  branches, annotations from failing schemas) comes from evaluation
  plugins.
- **Annotations from failing schemas are dropped**, as the spec says.
  Plugins see every one (the `annotation` hook), which is how one that
  needs them keeps them (see
  [The API grows for general needs](../../principles/api-grows-for-general-needs.md)).

## Known limitations

- What `annotation` does with a name depends on which dialects are in the
  config. Adding a dialect can make a call that worked throw, whatever
  dialect annotated the node. Passing `dialectUri` or a keyword URI avoids
  it.

## What's evaluated

With the `evaluated` option, annotating attaches the property names or
item indexes a passing schema evaluated (its marks, see
[Evaluation model](../../specs/kernel/evaluation-model.md)) to each object
and array, as `data.evaluated`. The instance lint rule `unknown-value`
reads it (see [Linting instances](../lint/instances.md)).

- It's the union over every passing application to the node: the entry,
  and each operation that applies something to a child. `applyTo` in
  `src/kernel/instrumented.js` gives the child's schema a set, and if
  the schema passes, the set goes on the annotations list next to the
  child. Annotations from failing schemas are already dropped from that
  list, and nothing is attached to an invalid instance, so the marks are
  kept like annotations, by the same code.
- Every object and array a passing schema applies to gets a set, even an
  empty one, so every property of `{ type: "object" }` is unevaluated.
  Rejected: leaving it off where no passing schema could mark anything
  (`{ type: "object" }`, `true`), which the evaluator knows without
  extra work.
- `additionalProperties: true` evaluates what it covers, as it does for
  `unevaluatedProperties`. With the option, the optimizer keeps marks
  (`marks` in its mode): `fold-passing.js` otherwise folds an operation
  that applies `pass` to children into `pass`, so `properties: { a: true }`
  and `additionalProperties: true` would mark nothing.
- It's an option, off by default. On for every `annotate`, it took 1.00
  (SchemaStore `package.json`), 1.29 (`tsconfig.json`), and 1.41
  (OpenAPI 3.0) times as long (B/A, in-process). As an option, it takes
  1.21, 1.31, and 1.41 times as long as annotating without it, and
  without it, annotating, BASIC, and plugins are as fast as before
  (0.97–1.02).
- What got it from 1.49–1.71 to that: a set only for an object or array; no set
  for a schema none of whose groups can mark; groups marking their
  schema's set directly when none of them reads marks, since a failing
  group makes the schema fail, which drops the set; and a node with one
  application keeping that set instead of a copy. Rejected: a schema
  applied to a child marking its caller's set directly, through a fourth
  argument to schema evaluators. It was worth about 4% with the option,
  and made plugins 7% slower.

Rejected:

- **An `unevaluated` selector, added by a pass, that annotates what it
  selects.** It only sees its own application's marks, so with an
  `allOf` whose branches each describe a different property of the same
  object, it would report both properties. A tool would have to
  count applications to find what none of them marked. Its annotations
  would also be under the keyword that applied it, like `properties`.
- **Marks in `afterSchema`.** Every plugin would pay for the argument
  (an extra argument cost hooks that do nothing 1–3%, see
  [Plugins](../kernel/plugins.md)). Each plugin would also have to work
  out which schemas are the first on a child, and drop the marks of
  schemas whose enclosing schema fails, which the annotations list
  already does.
- **Keyword annotations.** The spec defines annotations of
  `properties`, `patternProperties`, and `additionalProperties` as the
  names they evaluated. A tool reading them would need a list of keyword
  URIs and would miss custom keywords (see
  [Meaning comes from the kernel](../../principles/meaning-from-the-kernel.md)).

## Formats that don't assert

With the `formats` option, annotating checks each `format` that doesn't
assert and attaches the names of the formats a value isn't in, as
`data.invalidFormats`. The instance lint rule `invalid-format` reads it
(see [Linting instances](../lint/instances.md)).

- The kernel checks it because only the kernel knows which format a name
  is: `format`'s annotation is its name, and each dialect maps names to
  its own definitions. A rule only sees the name.
- A failure goes on the annotations list, with a key that isn't a URI, as
  marks do, so a failing schema's is dropped and an invalid instance gets
  none. A format is listed once on a node, though more than one schema can
  say it.
- A format that doesn't assert has its definition loaded when compiling,
  if the config has it. One it doesn't have isn't checked, and isn't an
  error.
- It's an option of its own, not part of `evaluated`, so each option means
  one thing. Annotating modes are bits (`Annotating` in
  `src/kernel/validator.js`), and each combination is its own evaluator.
- Its cost is within the harness's noise: 0.97–1.00 on `tsconfig.json`
  and OpenAPI 3.0, with and without `evaluated`. On `package.json` the
  medians were 0.99 and 1.02, with wide ranges. Without it, annotating,
  BASIC, and plugins are as fast as before.
- Rejected: turning `validateFormats` on for linting. Failing formats
  would be validation errors, and an invalid instance gets no
  annotations, so no instance rule would run.
