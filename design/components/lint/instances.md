# Linting instances

Proposed, nothing built. Lint checks schemas, and validation checks
instances. Some things about an instance are only known from its schema
but aren't errors: a property the schema doesn't mention is valid in an
open schema, but is often a typo. Linting an instance reports those.

## How it fits

- An instance is linted after it's validated with annotations, as a
  unified pipeline on the instance's AST, like linting a schema. Rules
  are plugins that walk the instance tree.
- Most rules read annotations, which are plain data on each node (see
  [Annotations](../validation-api/annotations.md)). A rule about what an
  annotation means finds it by keyword URI, as schema rules do (see
  [Rules](rules.md)).
- Annotations are attached only if the instance is valid, so rules lint
  valid instances. An invalid one gets its errors instead.
- The language server is the main use: unknown and deprecated
  properties are what someone editing a config file wants marked.

## Rules

### Unknown properties

A property that no passing schema evaluated: what `unevaluatedProperties`
would see at that object. With `unevaluatedProperties: false` (or
`additionalProperties: false`) it's already an error, so this is for
open schemas.

- "Evaluated" is the kernel's marks, so a property matched by
  `properties` or `patternProperties`, or covered by any
  `additionalProperties` schema, is known, including
  `additionalProperties: true`. That follows
  [Meaning comes from the kernel](../../principles/meaning-from-the-kernel.md)
  and [Lint reports what's true](../../principles/lint-reports-whats-true.md).
  An explicit `additionalProperties: true` describes the properties it
  covers.
- The message suggests a close name from the passing schemas' property
  names, so a typo gets its fix.
- Items past what a schema evaluates (`unevaluatedItems`) could be the
  same rule. Open: whether that's ever useful.

#### Getting the marks

Marks are never on nodes, and plugins don't see them. What the rule
needs is every mark on an object from every passing application to it:
the entry, and each operation that applies something to a child
(`property`, `eachProperty`, `item`, `eachItem`, `contains`,
`itemSequence`). One schema's marks aren't enough. With
`allOf: [{ properties: { a: { properties: { x: {} } } } }, { properties: { a: { properties: { y: {} } } } }]`,
`a` gets two applications: one marks `x`, the other `y`, and neither is
unknown.

Proposed: an evaluation mode that keeps marks the way annotations are
kept.

- `applyTo` in `src/kernel/instrumented.js` is where an application to a
  child starts. In this mode it passes the child's schema a set. If the
  schema passes, the set goes on the annotations list next to the child.
  Annotations from failing schemas are already dropped from that list, and
  annotations are only attached if the instance is valid. So marks from a
  failing branch don't count, and an invalid instance gets none.
- Each node gets the union of its sets as plain data, like annotations,
  in a public field. JSON Schema defines evaluated properties and items,
  and a language server can use them to show what a schema doesn't
  describe.
- The optimizer has to keep marks too. `fold-passing.js` folds an
  operation that applies `pass` to children into `pass` when nothing
  reads marks, so `properties: { foo: { description: "…" } }` marks
  nothing, because `drop-groups.js` leaves `description` out first, and
  `additionalProperties: true` marks nothing either. Without this, every
  property that has only a description would be unknown. The mode tells
  the optimizer that marks are read.
- What it costs: a set for each application to a child, only in this
  mode. Not measured.

Rejected:

- **An `unevaluated` selector, added by a pass, that annotates what it
  selects.** It only sees its own application's marks, so with the
  `allOf` above it would report both `x` and `y`. The rule would have to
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
  names they evaluated. A rule reading them would need a list of keyword
  URIs and would miss custom keywords (see
  [Meaning comes from the kernel](../../principles/meaning-from-the-kernel.md)).

### Deprecated

A property or value whose schema has `deprecated: true`. It's an
annotation for this purpose that nothing else acts on.

### Annotation-only assertions

When `format` doesn't assert (`assertFormats` is off), a value that isn't
in its format. Likewise `contentEncoding`, `contentMediaType`, and
`contentSchema`, which the spec says not to fail validation on: a string
that doesn't decode, doesn't parse as its media type, or doesn't match
its `contentSchema`.

### Value is the default

A value equal to its schema's `default` can be left out. A style rule,
for config files where every default is copied.

### `readOnly` and `writeOnly`

A `readOnly` value in something being written, or a `writeOnly` one in
something being read. The rule needs to be told which way the instance
is going. It matters most for OpenAPI, so it might belong in
`@hyperjump/openapi`.

### Duplicate keys

Not about the schema, but `JSON.parse` keeps only the last value of a
repeated key without saying so, and the instance AST has every one.

## Not rules

- An instance that matches more than one `anyOf` alternative, and
  similar checks on which branches pass, say something about the schema,
  not the instance.
