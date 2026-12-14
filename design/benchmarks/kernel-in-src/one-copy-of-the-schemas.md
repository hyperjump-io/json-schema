# One copy of the schemas, and what's read recorded when lowering

First recorded 2026-10-24.

Passes return the schemas they replace, and `optimize` puts them in one
copy: 0.15–0.3 ms saved on `tsconfig.json` and OpenAPI 3.0, nothing on
`package.json`.

Whether anything reads marks or the dynamic scope was asked by
`fold-passing` (1.7 of its 4.9 ms) and again by `fast.js` each time it
built an evaluator (2.0 ms for the dynamic scope on a draft-07 schema).
Lowering records both in the kernel's `reads` now, once per compile: about
0.3 ms more lowering on `tsconfig.json`, against 0.3–0.4 ms less
optimizing and building for FLAG (`time-phases.ts`).
