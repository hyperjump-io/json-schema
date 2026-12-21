# Implication and exclusion (`src/kernel/implies.js`)

What `implies`, `excludes`, `overlapping`, and `comparable` know is in
their JSDoc. Lint's `redundant-all-of-any-of-schemas`,
`covered-one-of-schemas`, and `exclusive-one-of-schemas` read them. They're
in the kernel because they're about what expressions mean, and know
nothing about documents.

- **`schemas` is a table** of each handle's group expressions, not the
  kernel or a lint document, because lint and an optimization have
  different ones.
- **A pattern is compiled each time** it's checked against a value. No
  benchmark schema does that while it's optimized.
- **Two `multipleOf` divisors alone never exclude each other**, because
  of 0.
- **A schema that applies itself in an `any` or `one` is left out
  there**, which only makes less known. The depth limit doesn't stop
  this, because nothing is compared on the way down.
- **A schema applied in more than one place** is looked into once per
  expression it's compared with. Without that, 20 levels of schemas that
  each apply the next twice took minutes, and 12 levels of `one`s took
  2 seconds. With it, 24 levels take 30 ms.

## Ruling pairs out

Comparing every pair of a long `anyOf` is quadratic, so lint compares
only the pairs `overlapping` and `comparable` don't rule out.

- **One kind of key is used for a list**, the one that leaves the fewest
  pairs, so expressions go in buckets and finding pairs compares nothing.
  Rejected: ruling a pair out by any kind, which is a test for each pair
  again.
- **A test compares it with `implies`** on random expressions, so what
  `implies` learns can't be lost here silently. It found that an
  expression that might allow nothing needs fewer keys for `comparable`.
  On 2026-11-24, the three rules reported the same 2,274 messages on the
  73 benchmark documents with it and without, and in 500,000 random
  lists no ruled-out pair passed the same instance or was implied.

## Rejected

- **Evaluating instead**, as `keyword-implied-by-const-or-enum` does.
  There's no finite set of instances to try except for `equals` and
  `oneOfValues`.
- **Taking a pair being compared to imply**, to find that two schemas
  that apply themselves the same way imply each other. A result found
  from that assumption can't be kept if it turns out wrong, so every
  result would have to remember what it assumed.
- **An optimization that leaves out what's implied** in an `any` or
  `all`. In `fast`, `any` already stops at the first that passes, so
  it's only worth what `combine` and `dispatch` could do afterwards, and
  every first `validate` would pay for it. The 49 benchmark schemas have
  44 such expressions, 30 from one mistake in one schema.

## Open questions and limitations

- **The dynamic scope.** A schema both expressions apply is taken to
  have the same result in both, but one that reads the dynamic scope
  could be applied through different resources. An optimization would
  have to leave those out (`kernel.reads`). Lint leaves out schemas in
  other resources with a dynamic anchor (see
  [Redundant, covered, and exclusive schemas](../lint/redundant-schemas.md)).
- **`any` in `b` needs one of its expressions to be implied**, so
  `type: ["string", "number"]` isn't known to imply `anyOf` of the two.
- **`multipleOf`, `matches`, `contains`, and the switches** imply only
  themselves. A multiple of 4 is a multiple of 2, but only as decimals.
- **`eachProperty`** is only compared with the same selector.
