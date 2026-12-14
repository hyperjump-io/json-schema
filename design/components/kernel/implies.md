# Implication and exclusion (`src/kernel/implies.js`)

`implies(schemas)(a, b)` says whether every instance that passes the
expression `a` passes `b`. Lint's `redundant-all-of-any-of-schemas` and
`covered-one-of-schemas` read it. It's in the kernel because it's about
what expressions mean, and knows nothing about documents.

- **`true` is sure, and `false` is "not known".** It never evaluates
  anything. What it knows is in its JSDoc.
- **It's about the result only.** Whoever leaves an expression out has
  to check marks and annotations too.
- **`schemas` is a table** of each handle's group expressions, not the
  kernel or a lint document, because lint and an optimization have
  different ones. A schema not in it implies only itself.
- **Each limit is compared on its own**, so `minimum` and `maximum`
  imply one `range` with both.
- **Values are checked against operations** that need no schema, so
  `enum: ["a", "b"]` implies `type: "string"` and `maxLength: 1`. A
  pattern is compiled each time, which no benchmark schema does while
  it's optimized. An invalid pattern isn't known, because a restored
  kernel isn't checked.
- **What depends on more than the instance doesn't imply itself**: an
  `unevaluated` selector, `dynamicApply`, and `opaque`.
- **Operations' domains** (`domains` in `kernel.js`) are how a `typeIs`
  implies an operation that doesn't apply to its types.

## Exclusion

`excludes(schemas)(a, b)` says whether no instance passes both, with the
same table and answer. It's `implies(a, not b)`, so the two are built
together, and `implies` asks it what implies a `not`.

- **It's decided for each type of instance.** An operation passes every
  instance it doesn't apply to, so `maximum: 3` and `minimum: 5` don't
  exclude each other. Two expressions do if, for each of the six types,
  one can't pass it or what they say about it can't both hold (see
  `excludes`' JSDoc).
- **Each side is everything that has to pass**, its `all`s and the
  groups of the schemas it applies, as one list, so a `type` in one
  keyword and limits in another are seen together.
- **A side's own limits count**, so `excludes(a, pass)` is "nothing
  passes `a`".
- **`multipleOf` and `integer` need a multiple within the limits**: of
  the least common multiple of every divisor (1 for an integer), within
  every `range` on both sides, so `type: "integer"` with `maximum: 2.5`
  excludes `minimum: 2.2`. It's exact, worked out with decimal digits.
  Two divisors alone never exclude each other, because of 0.
- **A property decides if one side requires it**, so different `const`s
  for a required property exclude each other, which is the tag
  `dispatch` finds. `propertyEquals` is read as requiring the property.
  - Every `property` for it and every `eachProperty` whose selector
    selects its name, on both sides, is compared. So a required property
    excludes `additionalProperties: false` without it, and OpenAPI's
    `Reference` excludes its `Schema`.
  - Its name is checked against `eachPropertyName`.
  - A selector that reads marks isn't known to select a name, and
    neither is a pattern that isn't valid.
- **`not`** on one side is excluded by whatever implies its expression,
  for the type. The functions call each other through `not` to a depth
  of 16.
- **A schema that applies itself in an `any` or `one` is left out
  there.** Each of their expressions is a side of its own, made knowing
  which schemas' groups it's already in. Leaving out something that has
  to pass only makes less known. The depth doesn't stop this, because
  nothing is compared on the way down.

## Ruling pairs out

Comparing every pair of a long `anyOf` is quadratic.
`overlapping(schemas)(expressions)` says, for each one, which others it
might pass an instance with, and `comparable` which it might imply or be
implied by. Lint compares only those.

- **A pair that's ruled out surely excludes each other**, so it's never
  one `excludes` doesn't know, and neither implies the other unless
  nothing passes it.
- **Each expression gets keys**: its types, the values it allows, or the
  values it allows for a property it requires. Two with keys of the same
  kind and none in common are ruled out. A value's key is its JSON with
  properties in order.
- **One kind of key is used for a list**, the one that leaves the fewest
  pairs, so expressions go in buckets and finding pairs compares nothing.
  Rejected: ruling a pair out by any kind, which is a test for each pair
  again.
- **An expression without a key is compared with every other one**, and
  so is one that nothing passes as far as its keys say. That one implies
  everything, which `implies` might know.
- **A property's values are keys for `overlapping` only if nothing but
  an object passes**, because two schemas with different values for a
  required property both pass a string. For `comparable`, an object
  being able to pass is enough.
- **For `comparable`, required properties are keys too**, since one
  that implies another requires every property it does. Each expression
  is keyed by its rarest required property, so one they all require,
  like `id`, doesn't make one bucket.
- **For `comparable`, an expression that might allow nothing has fewer
  keys**, because it implies everything, and `implies` can know that
  from one part. One with an `any` or `one` is keyed only by type, and
  one with values isn't keyed by properties.
- **A test compares it with `implies`** on random expressions, so what
  `implies` learns can't be lost here silently. It found the case above.
  On 2026-11-24, the three rules reported the same 2,274 messages on the
  73 benchmark documents with it and without, and in 500,000 random
  lists no ruled-out pair passed the same instance or was implied.

Lint's `exclusive-one-of-schemas` reads `excludes`. In the 39 benchmark
schemas, no `allOf` is a contradiction, and 94% of `oneOf`s are
exclusive. After `fast` optimizations, 211 of the 516 `one`s left are,
197 in `cql2`. Making those `any` isn't used
([An exclusive `one` as `any`](../../benchmarks/kernel-in-src/exclusive-one.md)).

## A schema applied in more than one place

A schema is looked into once per expression it's compared with, however
many places apply it (`once`, `branchCanPassType`, `excludeFor`).
Without that, 20 levels of schemas that each apply the next twice took
minutes, and 12 levels of `one`s took 2 seconds. With it, 24 levels take
30 ms, and the benchmark corpora are unchanged. What's known is always
kept. What isn't is kept only if nothing was cut off while finding it (a
cycle, the depth limit, or a schema `conjuncts` left out), because it
might be known from somewhere else.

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
