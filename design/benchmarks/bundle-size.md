# Bundle size

How much of the library a browser app gets for what it uses.
`npm run bundle-size` bundles each entry with Vite 8.3.4, minified, for
browsers. "Up front" is the entry chunk and its static imports. "Total"
adds chunks loaded by `import()`, which is how lint's recommended rules
load. Sizes of parts in the notes are before minifying, from
`benchmark/bundle-size/breakdown.ts`.

The `v1-*` entries do one operation with the v1 dialect, and
`all-dialects-validate` validates with every dialect. Measured 2026-10-29,
with [the operations as functions](../components/api/README.md):

| Entry | Up front | Up front, gzipped | Total | Total, gzipped |
| --- | --- | --- | --- | --- |
| v1-validate-flag | 171.0 kB | 45.8 kB | 194.6 kB | 51.1 kB |
| v1-validate-basic | 172.4 kB | 46.2 kB | 196.0 kB | 51.6 kB |
| v1-bundle | 117.7 kB | 32.6 kB | 117.7 kB | 32.6 kB |
| v1-lint | 125.2 kB | 35.4 kB | 228.5 kB | 59.3 kB |
| all-dialects-validate | 184.8 kB | 47.9 kB | 208.4 kB | 53.4 kB |

- With the operations as methods, every `v1-*` entry was one bundle,
  229.4 kB up front: validating brought in bundling, linting, and every
  output format.
- Bundling and linting don't compile, so they leave out the evaluators and
  optimizations: 49% and 45% smaller up front.
- FLAG is 25% smaller up front. The instrumented evaluator (39 kB) is
  loaded with `import()` only for output formats, plugins, annotating, and
  JSON text or ASTs. `validatorFor` and `annotatorFor` import it
  statically, because they're synchronous.
- None of the savings happen without `"sideEffects": false`, which
  browser has too.
- `unified` isn't in any bundle: the resolver is a plain function (see
  [Schema validation](../components/schema-validation.md)), and browser
  doesn't create `rejson` and `jref` processors when its module loads
  (16 kB). Entries that don't lint leave out `vfile`, `vfile-message`, and
  `rejsonParse` (8 kB up front, 1.8 kB gzipped). Linting uses them.
