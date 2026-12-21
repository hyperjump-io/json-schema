# Lowering for lint

Lint runs without compiling or retrieving anything, so it lowers each
document itself, in the normal form (`LintDocument.schemas`, lowered in
`src/lint/document.js`, which shares `lowerKeywords` with compiling).
`lowerKeywords` is asynchronous and reads a schema the way its inputs say
(`Reader`). A document's schemas are read as targets, as compiling reads
them, with browser's step functions and `reference: "manual"`, so nothing
is followed. A schema a rule makes from other schemas' keywords isn't in a
document, so it's read as nodes (`nodeReader`):

- A subschema is `apply` of its location, and a reference is `apply` of
  the URI it resolves to. The dynamic anchors of a resource in the
  document are known. A dynamic reference into a document that isn't
  retrieved can't be decided, so it lowers to `dynamicApply`, which can
  only overstate which schemas might apply.
- A keyword whose value can't be lowered has no group: one that doesn't
  fit its shape in a broken document, or one its `check` rejects
  (`"maximum": "x"`, because shape `"data"` fits anything). Neither does a
  keyword that reads such a sibling, like `additionalProperties` next to a
  `patternProperties` with an invalid pattern. Lowered without the
  sibling, it says what it wouldn't with it, and rules that reason about
  what a schema allows were wrong (seven of them on 2026-11-24). Lint
  reports the value, and the rules about the
  keyword wait until it's fixed. Rejected: leaving the sibling out, and
  having each rule check for a sibling its keyword didn't read.
- Every keyword's value is parsed by its shape, including keywords without
  `lower`, so the references in `definitions` are found too.
- **Where each operation came from** (`cameFrom`, in `lower.d.ts`): if
  the keyword can't be lowered without a sibling, everything came from
  both. Rules ask `cameFrom`, so they don't depend on the order a keyword
  declares its siblings.

What lint knows from the expressions is in `src/lint/analysis.d.ts`.

- A `cases` only applies where its condition can pass, which is why
  conditions say their type.
- **References** are the inputs of the `"reference"` shape and the schemas
  that are references.

Rules read operations without naming a keyword, unless they're about a
keyword's syntax (`then-else-without-if`). Which rules name one is in
[Rules](../../components/lint/rules.md).
