# `static-unevaluated.js`

Without plugins. An `unevaluated` selector becomes one that doesn't read
marks where what the other groups in its schema mark is known without
the instance. `eachProperty({ unevaluated })` selects the names they
don't mark (`except`), and `eachItem({ unevaluated })` starts after their
prefix. One whose siblings mark everything is `pass`. When nothing reads
marks, the evaluators don't track them. FLAG is about 15% faster on the
v1 and 2020-12 suites, where `unevaluated*` was a third of the time. It
resolves 55 of the 2020-12 suite's 70 test cases that have them. The
rest depend on the instance.

What's marked is known from the operations. `any`, `one`, and `cases`
count only if nothing they apply marks anything. `contains`,
`dynamicApply`, and `opaque` are never known, but it runs after
[`static-dynamic-scope`](static-dynamic-scope.md), which usually leaves
an `apply` for a `dynamicApply`.

It only needs a passing schema's marks: if a sibling fails, so does the
schema. That holds when annotating, because only a passing
schema's annotations are kept: annotating OpenAPI 3.1 documents took
0.79–0.85 times as long with it.
It doesn't hold with plugins, which see failing results and annotations
that aren't kept.

- **A group that reads marks only sees what the groups before it mark**,
  because those groups are evaluated in order, after the rest. So a group
  after a selector that reads marks isn't counted. A custom keyword next
  to `unevaluatedProperties` can give a schema two selectors of a kind,
  and counted, each would be covered by the other and both become `pass`.
- **What an unknown operation marks isn't known**, so the selector stays.
  The operations that mark nothing are listed, so an operation added to
  the kernel isn't taken to mark nothing.
