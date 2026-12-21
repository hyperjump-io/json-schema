# `static-dynamic-scope.js`

What it does is in its JSDoc. It's the elimination of dynamic references
in Attouche et al., "Validation of Modern JSON Schema: Formalization and
Complexity" (POPL 2024,
[doi:10.1145/3632891](https://dl.acm.org/doi/10.1145/3632891), section 8),
made from the entry and only as needed.

- **Copies can be exponential**: validating with dynamic references is
  PSPACE-complete (`choices` in the tests encodes the paper's proof), so
  it gives up past one copy per schema that can read an anchor.
- **Not tracking the scope is most of the gain**: with every
  `dynamicApply` resolved but the scope tracked, FLAG took 0.915–0.972
  times as long. So schemas that read it and weren't copied are
  removed. Every meta-schema resource defines `"meta"`, so tracking
  can't be left out only for resources without anchors.
- **It gives up if what it resolves always applies itself**, like
  `{ "$dynamicAnchor": "x", "$dynamicRef": "#x" }`. Compiling can't
  refuse it, because what a `dynamicApply` applies isn't known then.
  Resolved, it would be an `apply` of itself in a kernel that doesn't
  read the dynamic scope, where `fast` has no `try`, so it overflowed the
  stack without saying why. Tracking the scope, it's
  `ERR_EVALUATION_TOO_DEEP`. The check is about 0.05 ms of the pass's
  0.33 ms on a made-up kernel shaped like a meta-schema, whose 177
  schemas it all replaces.

On meta-schemas, FLAG `validate` is 37–43% faster, with plugins 8–13%,
and BASIC up to 12%. The pass costs about 0.12 ms.

## Rejected

- **The paper's translation as written**: n! to (n + 1)! copies of each
  schema for n resources, almost none reachable. It proves the
  reduction. It isn't an algorithm.
- **Copies by the list of resources entered**, the paper's context.
  Lists that leave the same readable anchors in scope are the same. The
  paper's section 7 algorithm memoizes by the same equivalence.
- **Giving plugins expressions with copies' `apply`s mapped back.** It
  copies expressions for a field plugins don't use, and plugins already
  see rewritten expressions, like `dispatch`'s `typeSwitch`.
- **Telling a copy's location from its handle**, by dropping what's after
  the space. Where a copy came from is the pass's to say, not a
  convention evaluators have to know.
- **Resolving only the anchors the entry's resource defines.** It covers
  the meta-schemas, but copies cost nothing when they aren't needed, and
  it leaves `tree` and `strict-tree` tracking the dynamic scope.

## Known limitations

- **No real schema here needs copies.** The budget is a guess, set by the
  tests' exponential schema, not by measurements. Going over it is never
  wrong, only slower, so it can change when a real schema needs copies.
