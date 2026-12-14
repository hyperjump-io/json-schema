# Kernel prototype from the schema AST

First recorded 2026-10-23.

A second prototype, in `benchmark/claude/kernel/`, built on
[the kernel spec](../../specs/kernel/README.md)'s operations and lowered
from the schema AST, with a table standing in for each keyword's `lower`.
It had FLAG closures for plain values with every operation, including
marks and the dynamic scope, and evaluation with plugins of plain values
and ASTs. BASIC and DETAILED came from the expressions, not keyword URIs.
It folded schemas that always pass and, with plugins, left out groups
with no effect the plugins can see (`dropGroups`). See also
[Optimizing with plugins](optimizing-with-plugins.md) and
[Lowering for lint](lowering-for-lint.md).

Against v2, FLAG was 1.06–1.14 times as fast on small and medium
`package.json` files, 2.5–2.7 on large ones, 1.3–2.15 on `tsconfig.json`
and OpenAPI 3.0, and 0.94–1.23 on the suites. BASIC was 1.03–3.2, and
every hook 0.91–1.27, on values and ASTs.

- Every test case and corpus lowers, including the dynamic scope and
  `unevaluated*` that depends on the instance. FLAG agreed with `validate`
  on every instance.
- About 8 million hook calls, BASIC, and DETAILED were the same as v2's,
  except 58 BASIC results where the kernel says a keyword explains its
  failure and `simpleApplicator` doesn't (such as `anyOf` with one
  schema).
- `dynamicApply` doesn't need dialect rules: whether `$dynamicRef` and
  `$recursiveRef` use the dynamic scope is decided when lowering.
- The check with plugins found a bug FLAG didn't: `hasProperty` passes
  non-objects, so as a condition it applied `dependentSchemas` to strings
  and arrays. Conditions now say their type
  ([the kernel spec](../../specs/kernel/README.md), `cases`).
- Merging property loops is what makes real schemas faster. Without it,
  `package.json` is half as fast as v2. The merged loop also needed
  `additionalProperties` to be "nothing else matched" instead of testing
  names again, and children to get marks only when they read them.
- Folding schemas that always pass was worth 10–20% on `package.json`.
- With every hook, it only matched v2 once the group's property loop
  stopped allocating on every property, subschemas lost an extra wrapper,
  and the dynamic scope was only tracked when something read it.
- Lowering, building closures, and annotating weren't timed.
