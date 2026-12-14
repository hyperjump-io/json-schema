# Evaluating for lint

Lint evaluates the lowered expressions on values in the document without
compiling (`evaluatorForLint` in `src/lint/evaluate.js`). A result is
pass, fail, or unknown, so a rule reports only what's sure.

- `documentForLint` finds every schema the document's expressions apply
  before evaluating: a subschema by its location, and a reference by what
  it found, with its document lowered. Evaluating is synchronous.
- **Unknown**, besides what `evaluate.d.ts` lists, is a schema applied to
  an instance it's already being evaluated on. `predicate` is evaluated
  with the keyword's `evaluate`.
- The logic is Kleene's: `all` fails if one fails, and is unknown if one is
  unknown and none fails; `any` and `one` likewise; `not` of unknown is
  unknown. A `cases` condition that's unknown gives the branch's result if
  it's the same as the rest's, and unknown otherwise. `contains` and
  `itemSequence` count what might pass as well as what does.
- **Marks** are sure (there if the schema passes) or might be. What an
  unknown subexpression marks, and what an unknown schema might mark
  (anything), might be. An `unevaluated` selector skips what's sure to be
  marked, and a property or item that might be marked can only make it
  unknown, not fail.
- An `unevaluated*` next to a keyword that wasn't lowered is unknown
  (`isWhollyLowered`). Otherwise, `unevaluatedItems` next to an `items`
  that wasn't lowered would reject every item.
- What a schema does on an instance is kept while one schema is evaluated
  for a rule (`evaluated` in `src/lint/evaluate.js`), so a schema applied
  to an instance in more than one place is evaluated on it once. Without
  it, schemas that each apply the next one twice are evaluated twice as
  often at each level. It isn't kept if a schema was cut off on the way,
  because it's unknown only from there. The evaluators that validate
  don't keep it.
