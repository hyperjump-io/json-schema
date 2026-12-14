# `static-dynamic-scope.js`

Each `dynamicApply` becomes an `apply` of what its anchor identifies, so
the evaluators don't track the dynamic scope. Evaluation always starts
from the entry, so the anchors in scope where a schema is applied depend
only on the path to it. A schema applied with different anchors in scope
is copied for each. It's the elimination of dynamic references in
Attouche et al., "Validation of Modern JSON Schema: Formalization and
Complexity" (POPL 2024,
[doi:10.1145/3632891](https://dl.acm.org/doi/10.1145/3632891), section 8),
made from the entry and only as needed.

- **Copies are by what the anchors a schema can read identify**: its
  own `dynamicApply`'s and those of everything it can apply. A schema
  that can't read any is shared and never rewritten. The first copy
  keeps its handle. Later ones are the handle, a space, and a number,
  which can't be a URI.
- **It's for every mode**, with the same hook calls in the same order.
  A copy has the handle it copies (`copyOf`), which the instrumented
  evaluator reports as its location, and shares its schema's
  `SchemaInfo` and `KeywordInfo`s. A `KeywordInfo`'s `expression` is the
  first copy's, so its `apply`s can name copies.
- **The common case has no copies.** The outermost anchor wins, so one
  the entry's resource defines, like a meta-schema's `"meta"`, is the
  same everywhere. Copies are for cases like the spec's `tree` and
  `strict-tree` applied from one schema.
- **It gives up past one copy per schema that can read an anchor**,
  leaving the kernel unchanged. Copies can be exponential: validating
  with dynamic references is PSPACE-complete (`choices` in the tests
  encodes the paper's proof).
- **Uncopied schemas that read the dynamic scope are removed**, because
  they'd keep the evaluators tracking it, and nothing left applies them.
  Not tracking it is most of the gain: with every `dynamicApply`
  resolved but the scope tracked, FLAG took 0.915–0.972 times as long.
  Every meta-schema resource defines `"meta"`, so tracking can't be left
  out only for resources without anchors.
  This is why a pass can return `null`.
- **A kernel with an `opaque` that reads the dynamic scope** isn't
  changed, because it would get the schema, not its copy.
- **A `dynamicApply` with no anchor in scope and no fallback** is an
  error when evaluated, so it stays and the scope is tracked. Copies keep
  their schema's resource, so the scope is the same.
- **It runs first**, so later passes see an `apply`.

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
