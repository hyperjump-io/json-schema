# Configuration comments

How directives work is in `src/lint/lint-rule.d.ts`.

- It's found by the `$comment` keyword's URI and by the unknown keyword's
  URI for `$comment` (`…/unknown#$comment`), so it works in dialects
  without `$comment`. Next to a `$ref` in draft-04 through draft-07, which
  replaces its schema, it's found by name, because nothing there is a
  keyword.
- `unknown-rule` and `unknown-directive` have the source
  `json-schema-lint` and can't be turned off.
- The rules that are used are read from the processor's `attachers`,
  where each `lintRule` plugin has its rule's ID. unified doesn't call a
  plugin that's off with `false`, so the processor is the only thing that
  has it. unified calls `attachers` private, so a major version could take
  it away.
  - Rejected: each rule adding its ID to a set when it's called. A rule
    off with `false` was unknown, so directives naming it became
    warnings.
  - Rejected: a list of this package's rules. It needs upkeep, and an off
    rule from another package would still be unknown.
- The prefix is the rules' source, `json-schema-lint`, spelled like
  `json-schema`, the source of schema and validation errors, so neither
  looks like a misspelling of the other.
- A directive covers a span of the document, and a message is in it if what
  it's about starts there. In text, that's offsets. A tree made from a value
  has no positions, so there it's the order its nodes are in (`spanOf`
  in `src/lint/document-order.js`).
- The first rule to run on a file reports the directive warnings before
  it runs, because `unified-lint-rule` gives every message added while a
  rule runs that rule's ID.
- Rejected: `unified-message-control`, which must run after every rule
  (see [Nothing has to happen in a particular order](../../principles/any-order.md)).
  Its marks are also points in document order, not nesting ranges, so a
  directive in a subschema would change the rest of its parent too.
  - What it has that this doesn't: `ignore` (the next node only);
    `reset`, `enable`, and `disable` for the initial state, which
    `.hyperjumprc` severities cover; and controlling any rule by source,
    where this controls only `lintRule` rules.
- Configuration comments in JSONC comments are deferred until the CLI
  reads JSONC. They would cover from the comment on, as in remark.
  Browser's parser supports comments (`allowComments`); the CLI doesn't,
  because it also decides which files are schemas.
