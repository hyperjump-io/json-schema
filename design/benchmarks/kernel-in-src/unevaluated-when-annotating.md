# Unevaluated when annotating

First recorded 2026-10-26.

`static-unevaluated` runs whenever there are no plugins, not only in fast
mode. It's sound when annotating: it only needs the marks of a passing
schema, and annotating keeps a schema's annotations only if it passes.

On OpenAPI 3.1 from `jsonschema-benchmark` (107 instances, as a `CORPORA`
file), B/A: `annotate` 0.787 (0.710–0.851), `annotateNode` 0.849. The
`annotateNode` number is less reliable: it annotated the same nodes every
round then, so their annotations added up (see
[Evaluating ASTs](evaluating-asts.md)).

Annotations compared on every node, on the instances and 10 mutants of
each, had no differences. With `except` missing a name on purpose, the
same script found 108.
