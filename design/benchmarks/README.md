# Benchmarks

How performance is measured. A result a decision rests on is in the design
doc about that decision. Comparisons with other implementations are
[`jsonschema-benchmark`](https://github.com/sourcemeta-research/jsonschema-benchmark)'s
job.

The benchmark code is in `benchmark/`:

- `ab/` times two revisions of `src/` in one process (`ab.ts`) and checks
  they give the same results (`ab-equal.ts`), on real-world schemas and
  instances in `data/`. They aren't committed, since most are other
  projects' files. `CORPORA` gives it others. Separate runs drift 10–15%,
  which is why both revisions run in one process. Run A/A before trusting
  a small difference.
- `npm run bundle-size` bundles the small entry scripts in
  `bundle-size/entries/`. Its results are in [Bundle size](bundle-size.md).
