# Modes

First recorded 2026-10-19.

`modes.bench.ts` timed every mode of a `Validator` on the v1 test cases v2
gets right, with each instance as a JS value, its JSON text, or a JSON AST
built before the timed part.

Mean time per run of the suite on 2026-10-21, the range of five runs:

| Mode | JS value | JSON text | JSON AST |
| --- | --- | --- | --- |
| FLAG | 0.21–0.22 ms | 2.27–2.72 ms | 0.33–0.35 ms |
| BASIC | 0.72–0.74 ms | 3.00–3.43 ms | 0.86–1.02 ms |
| DETAILED | 0.72–0.82 ms | 3.15–3.66 ms | 0.88–1.01 ms |
| Annotations | 0.84–1.21 ms | 2.62–2.89 ms | 0.70–0.78 ms |

- Parsing JSON text costs more than evaluating in every mode: about
  2–2.5 ms of every text row.
- FLAG on an AST is about 1.6 times slower than on a value, because an AST
  is evaluated through its nodes (see
  [Compile and evaluate](../components/kernel/README.md)).
- DETAILED costs about the same as BASIC, since both collect errors in one
  list (see [Output formats](../components/kernel/output-formats.md)).
- `annotateNode` is faster than BASIC on an AST. `annotate` is slower than
  `annotateNode` because it builds the AST from the value itself.
- 2020-12 gives results within a few percent of v1.
