# Configuration comments

- A `$comment` starting with `json-schema-lint-disable` turns rules off
  for its schema and subschemas, and `json-schema-lint-enable` turns them
  back on. The rule IDs after it (without their source) are the rules it
  covers; none means every rule.
- Scopes nest. The innermost schema with a directive covering a rule
  decides, so a subschema can turn a rule back on or off for itself.
- It's found by the `$comment` keyword's URI and by the unknown keyword's
  URI for `$comment` (`…/unknown#$comment`), so it works in dialects
  without `$comment` (draft-04, draft-06).
- A directive naming a rule the processor doesn't use is a warning
  (`unknown-rule`), and so is a `$comment` starting with
  `json-schema-lint-` that isn't a directive (`unknown-directive`). Both
  have the source `json-schema-lint` and can't be turned off. A rule made
  with `lintRule` and added to the processor is used, even if it's off.
  - The rules are read from the processor's `attachers`, where each
    `lintRule` plugin has its rule's ID. unified doesn't call a plugin
    that's off with `false`, so the processor is the only thing that has
    it. unified calls `attachers` private, so a major version could take
    it away.
  - Rejected: each rule adding its ID to a set when it's called. A rule
    off with `false` was unknown, so directives naming it became warnings,
    and it was module state.
  - Rejected: a list of this package's rules. It needs upkeep, and an off
    rule from another package would still be unknown.
- The prefix is the rules' source, `json-schema-lint`, spelled like
  `json-schema`, the source of schema and validation errors, so neither
  looks like a misspelling of the other.
- `lintRule` wraps `unified-lint-rule`'s. When a rule's transformer
  finishes, it removes the messages it just added where a directive turns
  it off. The first rule to run on a file reports the directive warnings
  before it runs, because `unified-lint-rule` gives every message added
  while a rule runs that rule's ID. Directives only affect lint rules, so
  schema problems can't be turned off.
- Rejected: `unified-message-control`.
  - It filters messages already on the file, so it must run after every
    rule. `.hyperjumprc` rules are added after the CLI processor's
    plugins, so it would run first and see nothing.
  - Its marks are points in document order, not nesting ranges, so a
    directive in a subschema would change the rest of its parent too.
  - What it has that this doesn't: `ignore` (the next node only);
    `reset`, `enable`, and `disable` for the initial state, which
    `.hyperjumprc` severities cover; dropping messages in gaps in the
    tree, which a schema AST doesn't have; and controlling any rule by
    source, where this controls only `lintRule` rules.
- A rule made with `unified-lint-rule` directly ignores configuration
  comments, and naming it in a directive is an `unknown-rule` warning.
- Configuration comments in JSONC comments are deferred until the CLI
  reads JSONC. They would cover from the comment on, as in remark.
  Browser's parser supports comments (`allowComments`); the CLI doesn't,
  because it also decides which files are schemas.
