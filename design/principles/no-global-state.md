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
