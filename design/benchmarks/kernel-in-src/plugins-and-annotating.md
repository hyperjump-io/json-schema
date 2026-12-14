# Evaluating with plugins and annotating

First recorded 2026-10-24.

`ab.ts` loads two copies of `src/` in one process and alternates them,
because separate runs drift 10–15%. B/A, median of 21 rounds:

| | `package.json` | `tsconfig.json` | OpenAPI 3.0 |
| --- | --- | --- | --- |
| Every hook: bit mask, `apply` without a closure | 0.987 | 0.950 | 0.986 |
| Every hook: and `cases` by type, `all` of two unrolled | 0.986 | 0.935 | 0.981 |
| Every hook: and locations built when read | 0.738 | 0.830 | 0.806 |
| A plugin that reads every location | 1.022 | 0.991 | 0.990 |
| Annotating | 0.981 | 0.978 | 0.992 |

- Building a JSON Pointer for every schema evaluated on a child was the
  biggest cost with plugins, so locations are built when read.
- Rejected: looping over an object without allocating instead of
  `jsInstance.entries`. A profile put 15% in `entries`, but it was counting
  loop bodies V8 inlined into it: no faster on `package.json`, 3–4% on the
  others.
- Annotating spends about 35% in `fromJs`, half of that building node
  locations. `@hyperjump/browser` caches encoded segments in
  `appendToLocation` (up to 10,000 names of up to 100 characters; 7,453 of
  `package.json`'s 161,581 names are different) and appends array indexes
  without encoding: `fromJs` 0.35–0.54, parsing 0.82–0.92.
