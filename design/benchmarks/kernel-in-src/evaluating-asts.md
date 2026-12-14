# Evaluating ASTs

First recorded 2026-10-26.

The language server evaluates ASTs with plugins and annotating, so
`instrumented.js` on ASTs is the path it depends on. Before these changes,
on small `package.json` files (FLAG = 1):

| FLAG | Every hook | AST, no plugins | AST, every hook | Annotating an AST |
| --- | --- | --- | --- | --- |
| 1.00 | 4.40 | 5.34 | 6.64 | 8.71 |

`ab.ts` got `node`, `nodeHooks`, and `annotateNode`, which evaluate ASTs
parsed beforehand. All numbers are B/A, median of 15–21 rounds.

- `astInstance.entries` builds an array instead of being a generator (it
  was 12.8% of a profile): 0.79–0.96.
- Without plugins or annotating, only the result and marks can be seen,
  so `instrumented.js` stops early where `fast.js` does: 0.71–0.95.
- `oneOfValues` looks scalars up in a set, as `fast.js` does, instead of
  `instanceEqual` with each value: 0.81 on `tsconfig.json`'s large enums,
  about 1 elsewhere. A `Set` compares scalars as `===` does except for
  `NaN`, which JSON doesn't have.
- When something reads marks, a group, or an expression in an `any`,
  `one`, or condition, that can't mark gets nothing, one that marks gets an
  empty set, and only one that reads marks gets a copy: 0.92–0.94 on
  OpenAPI 3.1 with every hook. The mode is only looked up when there are
  marks; looked up on every expression of `any` and `one`, corpora that
  don't read marks were 1.026–1.035.
- Annotations are one flat list for the evaluation, three items each, and
  a schema that fails cuts it back to its length at the start (a group
  doesn't have to: a schema fails if any group fails). `annotate`
  0.82–0.86, annotating an AST 0.77–0.85. The length is only set when the
  list is longer (setting it is a call into the runtime: 1.03–1.07
  otherwise), and neither is touched without annotating (1.03–1.23
  otherwise).
- `uniqueItems` buckets long arrays, as `fast.js` does
  ([Unique items](unique-items.md)): 0.45–0.79 on `.uproject`.
- A schema whose groups don't read marks is one `all` of its groups'
  expressions when there are no hooks, as in `fast.js`. Property loops read
  an AST object's children instead of `entries`, and property schemas that
  only check the type are checked in the loop with a mask. ASTs without
  plugins against HEAD:

  | `package.json` | `tsconfig.json` | OpenAPI 3.0 | GeoJSON | `.uproject` | OpenAPI 3.1 |
  | --- | --- | --- | --- | --- | --- |
  | 0.693 | 0.535 | 0.617 | 0.664 | 0.682 | 0.630 |

  With every hook it was 0.93–1.01.

Each change was checked with `ab-equal.ts` (with mutants) and
`check-src.ts`, and annotations compared on every node. The test suites,
which evaluate every case with `validateJson` too, caught mistakes made on
purpose that mutants of the corpora didn't (they don't change array
lengths).

Rejected:

- Converting an AST without error nodes to its value (`jsonValue`) and
  evaluating that with `fast.js`. Faster on small instances, but converting
  cost about as much as evaluating on `package.json` (0.58 to 2.01 ms on
  large files).
- An index of each AST object's property names for `has` and `get`:
  1.01–1.09. Lookups are rare (about 1,650 against 15,800 calls of
  `entries` on medium `package.json` files).
- Reading properties from children in the matcher that finds each group's
  properties: mixed (0.97–1.04), so it still uses `entries`.
- Checking an item schema that only checks the type in `eachItem`'s loop:
  GeoJSON 4–5% slower, because V8 had already inlined the call. A schema's
  `typeIs` of `array`, `itemCount`, and `eachItem` as one evaluator is
  done (GeoJSON 10% faster).
