# Annotating the JS value instead of its AST

First recorded 2026-10-24.

Rejected: evaluating the JS value when annotating without plugins, with
each annotation recording its location, and attaching the annotations to
the AST from `fromJs` afterwards. Evaluating got cheaper, but finding the
node of nearly every annotation and making a location for every value cost
more. `ab.ts`, B/A:

| | `package.json` | `tsconfig.json` | OpenAPI 3.0 |
| --- | --- | --- | --- |
| Finding nodes with a `Map` of each object's properties | 1.214 | 1.225 | 1.094 |
| A location keeps its node, small objects searched | 1.084 | 1.069 | 0.941 |
