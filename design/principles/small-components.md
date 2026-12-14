# Small components

Small packages in their own repositories, checked out as siblings and
linked with `file:` only while they change together, not workspaces or a
monorepo.

- The CLI is its own package, `@hyperjump/cli`, so the libraries don't
  depend on `unified-args` and the engine. It uses only this package's
  public API (see [The CLI](../architecture.md#the-cli)).
- New tools, like a language server, start in their own repositories.
- One way to do a thing. Lint rules are configured only as plugins, not
  also through a CLI setting.
