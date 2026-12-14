# Optimizations that were tried and aren't used

- Inlining the schemas `$ref` and `allOf` apply, before the kernel,
  saved about 3% on `package.json` as 2020-12 and nothing on the test
  suite. It made the first `validate` about twice as slow (7 to 13–15
  ms), half in the pass and half in building the 34% more keywords it
  copies, so it would take about 65,000 validations to make that back.
  Inlining in the kernel is [`combine`](combine.md), which costs much
  less and is worth much more without `annotate`.
- Finding the instance's type once per schema and only evaluating the
  operations for that type was up to 18% slower.
- Annotating a JS value by evaluating the value instead of its AST, and
  finding each annotation's node afterwards, was 7–8% slower on
  `package.json` and `tsconfig.json` and 6% faster on OpenAPI 3.0. Real
  schemas annotate almost every value, so nearly every annotation needs
  its node found, which evaluating the AST already has, and a location
  is made for every value evaluated.
- Choosing by type in a `one` where a type still has more than one
  schema was slower, and so was looking the type up by name instead of
  by index.
- Making a `one` whose expressions all exclude each other an `any`, in
  `fast`. After `dispatch`, it was about 1% on `cql2` and nothing on the
  other corpora, and the pass cost 0.4–3.6 ms. `dispatch` already
  leaves a `one` only the expressions that can pass the instance's type
  or tag, usually one.
