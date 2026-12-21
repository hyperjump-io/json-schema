# Validity and lint

| | Validity | Lint |
| --- | --- | --- |
| Question | Can the schema be used? | Is the schema likely wrong, or badly written? |
| Where | `shape`, `check`, and `resolve` hooks, while resolving | unified plugins that run after resolving, on the schema AST |
| Configurable | No. The dialect and keywords define it | On or off, `warn` or `error`, and options |
| Default | Always on, always errors | Off, unless a preset turns it on |

- A spec's MUST for a keyword's value is validity, and its SHOULD is lint,
  unless the implementation recovers (below). The spec's text decides, not
  its meta-schema, as v1 says. The draft meta-schemas forbid an empty
  `type` array, an empty `enum` in draft-06 and draft-07, and an empty
  array `items` in 2019-09, but the text allows them, so they're lint
  warnings.
- A keyword with no effect, a reference to something missing, and an
  unknown annotation-only `format` are lint. The schema still works.
- An unsupported `format` when formats are validated is validity, because
  the schema can't be compiled. The `format` keyword's `check` reports it
  for every schema in the document, so it's a `SchemaError` with a place,
  not a lowering error.
- A MUST the implementation recovers from is lint, at `error` in
  `recommended`, like a duplicate in an array that must be unique, or an
  `allOf: []`. Each has one meaning, so refusing a schema that can be
  understood helps no one. The resolver reads these schemas the same way;
  only the report is lint. `misplaced-dialect` and `misplaced-vocabulary`
  follow each draft's text, which is stricter than the resolver.
- `check` is for validity only. Its context has the keyword's schema, for
  requirements on siblings, but not other schemas or warnings. Rules read
  the resolved AST instead. Every keyword in a schema is identified before
  any is checked, so a check finds siblings after it.
