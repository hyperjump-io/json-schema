# No global state

Everything is per instance. With global state, two parts of an
application can't configure JSON Schema differently, and tests leak into
each other.

- Keywords, formats, and dialects are given to `jsonSchemaConfig`, not
  added to the module.
- Definitions are plain, stateless objects, so one definition can be shared
  by every config and dialect. Anything instance-specific comes through a
  context argument (see [Keywords](../specs/keyword/README.md)).
- State is separated by lifetime: the long-lived config has only what
  doesn't depend on a session, and everything that depends on registries
  belongs to a session and goes away with it (see
  [Sessions](../components/sessions/README.md)).
- State is kept on what it's about: a registry's entries in a private
  field, a marker on the entry it marks, not in a module-level map or set
  beside it. A module-level `WeakMap` is only a memo of a pure function of
  values that don't change, like the registry caches (see
  [Registries](../components/registries/README.md#making-sessions-cheap)),
  so it can't change a result the way a hidden input would.
