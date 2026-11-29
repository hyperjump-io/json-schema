# Evaluating for lint

Lint evaluates the lowered expressions on values in the document, like a
`default` or the values of an `enum`, without compiling
(`evaluatorForLint` in `src/lint/evaluate.js`). A result is pass, fail, or
unknown, so a rule reports only what's sure.

- Every schema the document's expressions apply is found before
  evaluating, by `documentForLint`: a subschema by its location, and a
  reference by what it found, with the document it's in lowered.
  Evaluating is synchronous.
- **Unknown** is a reference that can't be followed, a schema whose dialect
  isn't known, `dynamicApply` (the dynamic scope depends on what applies
  the schema), `opaque`, and a schema applied to an instance it's already
  being evaluated on. `predicate` is evaluated with the keyword's
  `evaluate`.
- The logic is Kleene's: `all` fails if one fails, and is unknown if one is
  unknown and none fails; `any` and `one` likewise; `not` of unknown is
  unknown. A `cases` condition that's unknown gives the branch's result if
  it's the same as the rest's, and unknown otherwise. `contains` and
  `itemSequence` count what might pass as well as what does.
- **Marks** are sure (they're there if the schema passes) or might be. What
  an unknown subexpression marks, and what an unknown schema might mark
  (anything), might be. An `unevaluated` selector skips what's sure to be
  marked, and a property or item that might be marked can only make it
  unknown, not fail.
- A result also says whether it might annotate the value, and whether it
  marks part of it, which are effects for
  `keyword-implied-by-const-or-enum`.
- A keyword that wasn't lowered isn't evaluated, so it passes, and a value
  that couldn't be parsed passes every schema, as when validating. What
  such a keyword would have marked isn't known, so its schema's marks
  might be anything, and an `unevaluated*` next to it is unknown
  (`isWhollyLowered`). Before 2026-11-24 it marked nothing, and
  `unevaluatedItems` next to an `items` that wasn't lowered rejected
  every item.
- What a schema does on an instance is kept while one schema is evaluated
  for a rule (`evaluated` in `src/lint/evaluate.js`), so a schema that's
  applied to an instance in more than one place is evaluated on it once.
  Without it, schemas that each apply the next one twice are evaluated
  twice as often at each level. It isn't kept if a schema was cut off on
  the way, because it's unknown only from there. The evaluators that
  validate don't keep it.
