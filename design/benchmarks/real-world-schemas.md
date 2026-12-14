# Real-world schemas

First recorded 2026-10-21.

`real-world.bench.ts` compared implementations on SchemaStore's
`package.json` schema (draft-07) with 3000 `package.json` files, its
`tsconfig.json` schema (draft-07) with 194 files, and the OpenAPI 3.0
schema (draft-04) with its examples and two more documents, one the 335 KB
openEO API. Instances are grouped by size: small (under 1 KB), medium
(1–10 KB), and large. `format` validation is off, and every implementation
agrees on every instance. `ata-validator` doesn't support draft-04,
`ajv` was only run on draft-07, and `schemasafe` can't compile
`package.json` or OpenAPI when it collects errors.

On small `package.json` files, FLAG took 1.94 ms for v2 and 0.411 for
`corvus`.

- `corvus` is the fastest at FLAG, 4.1–7.3 times faster than v2, and v2
  falls further behind as instances get bigger.
- The test suite makes v2 look worse than these schemas do.
  `ata-validator` and `schemasafe` are 2–4 times faster on the suite, but
  slower than v2 on small and medium `package.json` files and small
  `tsconfig.json` files.
  They're 2.4–4.3 times faster on large `package.json` files.
- `ajv` is 3.3–9.8 times slower than v2 on small and medium files and 1.4
  times faster on large `package.json` files. Why hasn't been looked into.
- Almost every instance is valid, so collecting errors mostly costs being
  ready to. v2 only collects errors on a second evaluation of an invalid
  instance, so its errors cost at most about 1.2 times its FLAG, and it's
  the fastest at errors on most groups. `corvus`'s errors cost 24–78 times
  its FLAG, and `ata-validator`'s the same as its FLAG.
