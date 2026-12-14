# Normal form

A pass rewrites expressions to their normal form before anything else, so
lint, the other passes, and evaluation with or without plugins see one
form of each meaning.

1. **A rewrite never changes** the result, the marks, or the annotations.
2. **A rule can change what's derived from expressions**, like whether a
   keyword explains its failure, and so what an output format reports. It
   always applies, so the output is the same for every evaluation. It's a
   change in the output, so it needs a new kernel version.
3. **Hook calls can depend on optimizations** (see
   [Optimizer](optimizer.md)), but are never wrong.

The rules:

- `all` and `any` in themselves are flattened, and `all` of one is the one
- `any` of one is the one. Both explain their failures, so BASIC leaves
  out the `anyOf` error that only said its schema failed.
- `oneOfValues` of one value is `equals`
- `typeIs` with no types is `fail`
- `pass` in `all` and `fail` in `any` are dropped
- Limits that always pass are dropped: a count's `min: 0`, and
  `exclusiveMin` or `exclusiveMax` that's `false` or has no limit.
  `range`, `stringLength`, `itemCount`, or `propertyCount` without limits
  is `pass`. So a keyword with its default value lowers the same as
  without it. `contains` with `min: 0` stays, because it marks what
  passes.
- A rule keeps what the expression applies to. `range` with equal,
  inclusive limits stays a `range`, not `equals`, because `range` passes
  every string and `equals` doesn't.
