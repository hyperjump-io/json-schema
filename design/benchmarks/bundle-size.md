# Bundle size

First recorded 2026-10-29.

How much of the library a browser app gets for what it uses, before and
after [the API as functions](../components/api/README.md).
`npm run bundle-size` bundles each entry with Vite 8.3.4, minified, for
browsers. "Up front" is the entry chunk and its static imports. "Total"
adds chunks loaded by `import()`, which is how lint's recommended rules
load. Sizes of parts in the notes are before minifying, from
`benchmark/bundle-size/breakdown.ts`.

The `v1-*` entries do one operation with the v1 dialect, and
`all-dialects-validate` validates with every dialect.

## Before the API as functions

At c332b10, every v1 entry was the same bundle, 229.4 kB up front
(57.8 kB gzipped) and 322.3 kB in total: the operations were methods, so
validating brought in bundling, linting, and every output format. The
recommended lint rules (143 kB) are most of the total.
`all-dialects-validate` was 255.6 kB up front.

## After the API as functions

At the end of the plan's stage 6, with the operations as functions and
browser without its `rejson` and `jref` processors:

| Entry | Up front | Up front, gzipped | Total | Total, gzipped |
| --- | --- | --- | --- | --- |
| v1-validate-flag | 171.0 kB | 45.8 kB | 194.6 kB | 51.1 kB |
| v1-validate-basic | 172.4 kB | 46.2 kB | 196.0 kB | 51.6 kB |
| v1-bundle | 117.7 kB | 32.6 kB | 117.7 kB | 32.6 kB |
| v1-lint | 125.2 kB | 35.4 kB | 228.5 kB | 59.3 kB |
| all-dialects-validate | 184.8 kB | 47.9 kB | 208.4 kB | 53.4 kB |

- Bundling and linting don't compile, so they leave out the evaluators and
  optimizations: 49% and 45% smaller up front.
- FLAG is 25% smaller up front. The instrumented evaluator (39 kB) is
  loaded with `import()` only for output formats, plugins, annotating, and
  JSON text or ASTs. `validatorFor` and `annotatorFor` import it
  statically, because they're synchronous.
- None of the savings happened without `"sideEffects": false`, which
  browser has too.
- `unified` left every bundle: the resolver calls its transformer
  directly instead of through a `unified()` pipeline, and browser no
  longer creates `rejson` and `jref` processors when its module loads
  (16 kB).

Once the resolver became a plain function (see
[Schema validation](../components/schema-validation.md)), entries that
don't lint lost `vfile`, `vfile-message`, and `rejsonParse`: 8 kB up
front, 1.8 kB gzipped. Linting still uses them.
