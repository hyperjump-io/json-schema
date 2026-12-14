# Optimizer

The optimizer rewrites expressions for evaluation. Without plugins,
anything that keeps the result and the marks is allowed, like inlining
`apply` or `not` of `not`. What's implemented is in
[Optimizations](../../components/kernel/optimizations/README.md).

With plugins, what plugins see can depend on the optimizations: which
schemas are evaluated as schemas of their own, how DETAILED nests, the
order of siblings, how often something is evaluated. A coverage plugin
reports what was evaluated, which is true of that evaluation. What
plugins see can't be wrong, though:

- **Every hook call is about what it says.** Each keyword group a merged
  operation came from still gets its own `beforeKeyword` and
  `afterKeyword`, with its own result, so an error is never reported at a
  keyword that didn't fail. Conditions stay recognizable: BASIC drops a
  condition's errors when `afterSchema` says it's a condition of the
  keyword that applied it, so inlining a condition can't lose that.
- **Nothing stops early** when a plugin needs every error. `any` stopping
  at the first that passes, `one` at the second, and a schema at its first
  failure are only without plugins. Leaving out what can't pass the
  instance's type or tag isn't stopping early: it's decided before
  anything is evaluated, and plugins get the errors of what's evaluated.
  A failing `anyOf` or `oneOf` has its own error and the errors of the
  schemas for the instance's type or tag, without the type or tag errors
  of every other schema. For a schema that applies itself through every
  branch, like a syntax tree, reporting those took time exponential in the
  instance's depth.

An optimization keeps this with a **source map**: each part of an
optimized expression says which keyword group it came from, so the
evaluator can make that group's hook calls with its result. Without
optimizations, evaluation with plugins makes the same hook calls as
before the kernel. With optimizations, it's checked by validity,
annotations, and the optimized hook calls being a subsequence of the
unoptimized ones.

Hook calls nest (see [Schemas and keyword groups](schemas-and-groups.md)),
so across groups, only the *matching* of a merged property loop can be
merged with plugins. One pass over the properties finds which groups'
operations each one is for, testing each pattern once and taking
`additionalProperties` as "nothing else matched", and which required
names the instance has. Each group then evaluates its matches between its
own hooks. The matches, by group, are the source map. Without plugins, the
evaluation is merged too. In a prototype, merged matching was worth 7–25%
with plugins on `package.json` and OpenAPI 3.0, and nothing where schemas
rarely have more than one property group.

Inlining a schema with plugins keeps its groups: an `inline` operation
holds them, so each makes its own hook calls, nested in the group that
applied the schema, and the schema's own hook calls are left out
([`combine`](../../components/kernel/optimizations/combine.md)). The
groups in the `inline` are the source map.

Optimizations can depend on which hooks the plugins have. Without an
`annotation` hook (BASIC, DETAILED), `annotate` has no effect, so a group
that only annotates is left out, and a schema left with nothing is `pass`
where it's applied. In the prototype, that was worth about 5–15% with
BASIC.
