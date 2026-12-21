# Values don't change

A config, its definitions, the built-in dialects, and a registry's entries
can't change once they're made. A change is a new value made from the
old one, like `registry.with(…)`.

- A schema resolved before a change wouldn't see it, so methods that
  change a config (`addDialect`, `addKeyword`) would leave it saying one
  thing and doing another.
- Nothing cached from a value that can't change goes stale, so caches
  need no invalidation (see
  [Registries](../components/registries/README.md#making-sessions-cheap)).
- A config reads its options once into frozen tables, because a caller's
  list it kept could change after.
- The built-in dialects, their definitions, and the format lists are
  frozen from the first release, because freezing them later would break
  code that changes them.
- A registry keeps a schema as JSON text, not the value, which a caller
  could change.
