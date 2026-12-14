# The kernel in `src/`

First recorded 2026-10-24.

`benchmark/claude/kernel/check-src.ts` checked `src/` against the last
commit before the kernel moved into it, on the corpora, the corpora as
2020-12, and the test suites: `validate`, annotations, BASIC, DETAILED, and
every hook call. Through `Validator`, every hook call had to be one the
baseline makes, in the same order. No differences in about 8 million hook
calls. The only BASIC differences (58) are errors for keywords the kernel
says explain their failure (`conditional`, `dependencies` with only
schemas, `anyOf` and `oneOf` of one schema).

Baseline time divided by `src/`'s (more than 1 is faster), one run.
"Every hook" is a plugin of hooks that do nothing.

| | FLAG | BASIC output | Every hook | First `validate` |
| --- | --- | --- | --- | --- |
| `package.json`, small | 1.64–1.80× | 1.57–1.64× | 0.95× | 0.82× |
| `package.json`, medium | 1.42–1.47× | 1.44–1.50× | 0.94–0.98× | 0.83–0.84× |
| `package.json`, large | 3.01–3.23× | 3.02–3.27× | 1.11× | 0.77–0.85× |
| `tsconfig.json`, small | 1.88–2.00× | 1.84–1.95× | 0.92–0.94× | 0.61× |
| `tsconfig.json`, medium | 1.32–1.36× | 1.54–1.57× | 0.85–0.86× | 0.62–0.84× |
| OpenAPI 3.0, medium | 1.99× | 1.92× | 1.03× | 0.88× |
| Test suites | 1.28–1.57× | 0.88–1.05× | 0.87–0.96× | 0.89–0.93× |

- "First `validate`" here isn't fair: `check-src.ts` compiles every case
  with the baseline while loading, so the baseline's compiler is already
  warm. Measured fairly, after the changes below, `src/` is 0.83–0.95
  times the baseline's time when both are warm and 0.93–1.05 cold, within
  the 1.5 times the plan allowed.
- `check-src.ts`'s "Every hook" runs after ASTs have been evaluated in the
  same process, which makes it worse. `jsInstance` and `astInstance` are
  instances of a class each: as object literals of the same shape they
  shared a hidden class, so `ops.typeOf` and the like weren't inlined once
  a call had seen both, and plain values with plugins got about 20%
  slower. With classes, every hook after ASTs went from 0.85–1.06× to
  1.01–1.26×. What's left (about 10% on small `tsconfig.json` files) is
  the closures seeing two kinds of instance, which only duplicating the
  code would avoid.
- Rejected: a second copy of `instrumented.js` for ASTs
  (`./instrumented.js?ast`). It did about as well, but needs a module
  specifier with a query, which not every tool supports.

## Phases of the first `validate`

`time-phases.ts`, per case, median of 7 rounds. Compiling includes
retrieving and resolving. Building is lazy, so it's timed with the first
evaluation.

| | Compile | Lower | Optimize for FLAG | Build fast, first FLAG | Optimize and build with plugins, first evaluation |
| --- | --- | --- | --- | --- | --- |
| `package.json` | 59–71 ms | 15–20 ms | 4.4–8.1 ms | 7.4–9.8 ms | 13–25 ms |
| `tsconfig.json` | 9.4–9.8 ms | 1.3–1.4 ms | 0.72–0.75 ms | 0.64–0.73 ms | 1.4–1.6 ms |
| OpenAPI 3.0 | 6.7 ms | 1.6 ms | 0.54 ms | 0.66 ms | 1.2 ms |
| Test suites | 0.058–0.066 ms | 0.016–0.022 ms | 0.003–0.006 ms | 0.003–0.007 ms | 0.006–0.014 ms |

- Lowering was about 40% of compiling, mostly parsing IRIs and browser's
  `get` for the same few answers (`package.json`'s 4,304 schemas: 1,824
  `session.get`s for 133 references, 3,840 `getDialect`s). `Lowerer` works
  out each referenced node, dialect, and resource IRI once per lowering.
  It caches the node, not the handle, because a reference to a schema
  that's still being lowered would wait on itself. Lowering small
  `package.json` files went from 38 to 15 ms, about 25% of compiling.
- `drop-groups` only runs with plugins: `fast.js` skips annotations
  anyway, and copying them cost 2.1 ms on `package.json`. `fold-passing`
  keeps the schemas it doesn't change (only 290 of 4,304 do), 4.1 to
  3.4 ms.
- Open: most of what's left in optimizing is iterating the kernel's
  `schemas`, an object with 4,304 keys in V8's dictionary mode (0.74 ms
  for a `for … in` table, 1.0 ms to check whether any group reads marks),
  paid by each pass and evaluator. A `Map` for `fold-passing`'s table was
  slower (4.4 ms), because the kernel needs an object again afterwards.
