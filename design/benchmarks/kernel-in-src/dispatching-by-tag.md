# Dispatching by tag

First recorded 2026-10-24.

tree-sitter's grammar schema has a `oneOf` of 14 rule types, each with a
`const` for `type`, and most rules contain rules, so evaluating every
schema of the `oneOf` (with plugins, or on an AST) is exponential in a
grammar's depth. `dispatch` evaluates only the schema for the tag. Corpus:
10 tree-sitter grammars, and GeoJSON, CQL2, and cmake-presets from
`jsonschema-benchmark`. Before and after (separate runs):

| | FLAG | Hooks that do nothing | BASIC | `validateJson` |
| --- | --- | --- | --- | --- |
| tree-sitter | 9.7 → 5.3 ms | 18.5 s → 8.4 ms | 2.9 s → 6.7 ms | 22 s → 42 ms |
| CQL2 | 0.42 → 0.28 ms | 159 → 2.5 ms | 0.45 → 0.28 ms | 119 → 3.1 ms |
| GeoJSON | 3.7 → 3.2 ms | 38 → 14 ms | – | 121 → 106 ms |
| cmake-presets | – | 261 → 237 ms | – | 328 → 285 ms |

- Looking the case up by the property's value in a `Map` (which compares
  scalars as JSON does) was 0.48–1.00 in `fast.js`. Keyed by a string of
  the type and value it was 0.93–1.08.
- The lookups are kernel operations, `typeSwitch`, `propertySwitch`, and
  `keySwitch` (by which property an object has), so every evaluator gets
  them without recognizing a `cases`. Against `fast.js` recognizing them:
  FLAG 0.84–1.00, hooks 0.62–0.99. With hooks, `package.json` and
  `tsconfig.json` got about 10% faster, because dispatching by type now
  applies with plugins.
- A tag that can't be parsed gets the expression as it was for that tag
  (`unparsed`). Passing it instead made 724 mutants pass that hadn't, and
  one CQL2 mutant fail: a tagged `oneOf` inside another `oneOf` that now
  had two passing schemas.
- On the mutants (23,620, and 8,600 from 30 SchemaStore schemas for
  `keySwitch`), results were the same, and every BASIC error was one
  reported before. Reporting only the schemas for the tag cut BASIC errors
  from 1,428,154 to 1,130 on the grammars and 1,537,883 to 53,582 on CQL2.
- The pass takes 3.9 ms on `package.json`, 0.3–0.4 ms on `tsconfig.json`
  and OpenAPI 3.0.
