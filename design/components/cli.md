# CLI

The `hyperjump` CLI is its own package and repository,
[`@hyperjump/cli`](https://github.com/hyperjump-io/cli) (`../cli`), with
its own [design docs](https://github.com/hyperjump-io/cli/blob/main/design/README.md).
It's separate so the libraries don't depend on `unified-args` and the
engine, and it uses only this package's public API.

- The lint rule tests use `src/lint/test-linter.js`, which parses and
  resolves the way the CLI does, without the engine.
