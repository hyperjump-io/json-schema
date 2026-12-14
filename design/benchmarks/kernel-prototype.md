# Kernel prototype

First recorded 2026-10-23.

A first, coarser prototype of [the kernel](../specs/kernel/README.md), in
`benchmark/claude/core/`. It lowered the compiled values, not the schema
AST, with bigger operations: one `object` for every property keyword, one
`array`, one `bound` for every limit, and `call` for keywords it didn't
lower. It didn't support the dynamic scope, more than one plugin, AST
instances, or annotating, and a schema whose `unevaluated*` depends on the
instance used evaluation with plugins even for FLAG.

Against v2, FLAG was 0.99–1.14 times as fast on small and medium
`package.json` files, about 3 on large ones, and 1.35–1.76 on
`tsconfig.json`, OpenAPI 3.0, and the suites. With every hook it was
0.98–1.28.

- FLAG agreed with `validate` on every instance, and about 4 million hook
  calls, BASIC, and DETAILED were the same as v2's.
- Merging a schema's object and array operations into one loop is what
  makes real schemas faster. Without it, the prototype is slower than v2
  on `package.json` and OpenAPI. Most of the rest is closures written for
  plain values.
- Small and medium `package.json` files hardly change: the merged property
  loop is 37% of a profile. The large ones are about 3 times faster, where
  v2 pays for `Object.entries` on big `dependencies` objects.
- Rejected: finding the instance's type once per schema and only
  evaluating its operations. It was up to 18% slower.
- With every hook, building JSON Pointers with `replaceAll` was 19.5% of
  the time. With `JsonPointer.append` it's as fast as v2 or faster.
- Lowering and building closures weren't timed.
