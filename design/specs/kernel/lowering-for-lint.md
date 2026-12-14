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
  what a schema allows were wrong (seven on 2026-11-24, such as
  `required-property-not-allowed`, `invalid-default-or-example`, and
  `single-value-range`). Lint reports the value, and the rules about the
  keyword wait until it's fixed. Rejected: leaving the sibling out, and
  having each rule check for a sibling its keyword didn't read.
- Every keyword's value is parsed by its shape, including keywords without
  `lower`, so the references in `definitions` are found too.
- Each group keeps its keyword's node and its sources' nodes, for where
  messages go.
- **Where each operation came from.** A keyword is lowered again without
  each sibling it read that's in the schema, and the expressions are
  compared. A field that differs came from the sibling (draft-04's
  `exclusiveMaximum` for `range`'s `exclusiveMax`, `minContains` for
  `contains`' `min`). An operation that's missing without it came from the
  keyword and the sibling (`if` and `then` for the `apply` of `then`'s
  schema), and so did everything if the keyword can't be lowered without
  it. The rest came from the keyword. A sibling with its default value
  lowers the same as without it, so nothing came from it. Rules ask with
  `cameFrom(operation, field?)`, so they don't depend on the order a
  keyword declares its siblings.

What lint knows from the expressions (`src/lint/analysis.js`: `appliesTo`,
`keywordAppliesTo`, `canPass`, `assertsOnItsOwn`):

- **The types a keyword applies to** are the types on which it can fail,
  mark, or annotate. A `cases` only applies where its condition can pass,
  which is why conditions say their type. A keyword with no effect in its
  schema (`uniqueItems: false`, `properties: {}`, an unknown keyword that
  isn't an annotation) applies to nothing. A sibling applies to what the
  keywords that read it apply to (draft-04's `exclusiveMaximum`).
- **Whether a keyword asserts on its own**: it has an operation that can
  fail without a schema, and applies none.
- **References** are the inputs of the `"reference"` shape and the schemas
  that are references.

In the prototype, these agreed with the keyword tables they replaced on
1,483 documents, except where the kernel knows more: 12,054 of 12,637
types, 12,756 of 12,783 assertions, and every reference. Every type that
differed, and all but 7 of the assertions, was a keyword with no effect
in its schema, which applies to nothing. The 7 were `dependencies` with
only arrays of names, which does assert on its own.
`contradictory-limits` reads `range`, `stringLength`, `itemCount`,
`propertyCount`, `contains`, and `hasProperty` without naming a keyword,
so it also finds v1's `requireAllExcept` with too small a
`maxProperties`. A rule about a keyword's syntax (`then-else-without-if`)
still names it. Which rules do is in [Rules](../../components/lint/rules.md).
