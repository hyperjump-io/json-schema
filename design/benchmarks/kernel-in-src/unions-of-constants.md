# Unions of constants, and nullable type switches

First recorded 2026-11-18.

`biome`, written by a Rust schema generator, was 2.95 times the fastest
implementation in `jsonschema-benchmark`. It has 2,102 `anyOf`s and
`oneOf`s of only `const`s or `enum`s, maybe with a `type`, and 835
nullable references (`anyOf` of a `$ref` and `{ "type": "null" }`). 30% of
its time was in `any`'s own evaluator. `dispatch.js` left unions of
constants alone, because their schemas are cheap
([`dispatch.js`](../../components/kernel/optimizations/dispatch.md)), but
each was still a call for each constant.

`dispatch.js` now does two more rewrites, both only in `fast`:

- An `any` or `one` of expressions that only pass some scalars is a
  `oneOfValues` (for `one`, the values only one of them passes). A
  `typeIs` beside the values leaves out values without the type, and
  `null` and `boolean` alone are their values. With plugins, the error
  would be the `anyOf`'s instead of each constant's, so it's left there.
- An `any` of one `typeSwitch`, maybe through schemas whose only group
  with an effect is one, and expressions that only check the type, is a
  `typeSwitch` where those types `pass`. It's left when anything reads
  marks, which the switch could make for an instance the types pass, or
  the dynamic scope.

`ab.ts` FLAG, B/A against HEAD, Node 26.3, 56 schemas: `biome` 0.595,
`railway` 0.909, `prettier` 0.914, the rest 0.95–1.02, geometric mean
0.987. `ab-equal.ts` found no differences.

Rejected: comparing a scalar `const` or `enum` in `fast.js`'s `property`
evaluator instead of calling the value's evaluator. 0.995 by geometric
mean, `prometheus` 1.013 and `ui5` 0.967: V8 already inlines the call.

## An `any` by type

First recorded 2026-11-18, after the two rewrites above.

`biome` then had no hotspot: about 80,000 evaluator calls a pass at about
25 ns each. About 1,500 were `any`s like a string or an object, which
tried the string schema first for every object.

`dispatch.js` made a `one` whose expressions can't pass the same type a
`typeSwitch`, but not an `any`, because it stops at the first that passes
and dispatching was slower. In `fast`, an `any` like that is a
`typeSwitch` now too. With plugins, it's kept, as `one` isn't.

On the 18 corpora it changes, 0.95–1.01; in a sweep of all 56 the gain was
about the noise (geometric mean 0.999), and nothing was slower.
`ab-equal.ts` found no differences.
