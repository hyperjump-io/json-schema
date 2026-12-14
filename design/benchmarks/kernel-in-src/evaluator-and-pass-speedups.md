# Evaluator and pass speedups

First recorded 2026-10-24.

`time-flag.ts`, FLAG with `src/` alone, before over after, measured change
by change. A profile of `package.json` showed 14% in the closure that
forwards to a schema's evaluator while it's being built: the first `apply`
of each schema kept calling through it.

| FLAG | Forwarding fixed | Bit mask | `any` of types | Unrolled | All, with `type-dispatch` |
| --- | --- | --- | --- | --- | --- |
| `package.json` | 1.08–1.22× | 1.03–1.07× | – | 1.07–1.08× | 1.21–1.34× |
| `package.json` (2020-12) | | | | | 1.30–1.47× |
| `tsconfig.json` | 1.2× | 1.05× | 1.08–1.12× | 1.16× | 1.36–1.49× |
| OpenAPI 3.0 | 1.15× | – | – | 1.1× | 1.08× |

- Fixing the forwarding in `instrumented.js` made every hook 3–5% faster.
- Choosing a `one`'s schema by type was 4–15% faster on `package.json`.
- `type-dispatch` as a pass was as fast as the same thing done while
  building the evaluator. It takes about 4 ms on `package.json` (9 ms
  cold), earned back after 10–15 small `package.json` validations.
