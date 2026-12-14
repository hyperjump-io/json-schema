# Pass values, not what provides them

A function, hook, or rule gets the values it needs, not the session,
config, or client they come from. What can retrieve or change stays out
of what only computes.

- Lint rules get a document whose references were followed up front, not
  a session. Rules that followed references as needed, from a session,
  needed session-keyed caches in five modules and linted SchemaStore
  about 5× slower, and hiding the session behind an object still left
  them depending on something that retrieves (see
  [Other schemas](../components/lint/other-schemas.md)).
- A keyword hook's context has only what that hook needs (see
  [Keywords](../specs/keyword/README.md#dependencies)), so not the whole
  config to find a vocabulary, or every definition when only `format`
  reads one.
- Evaluators never read the config, so a compiled schema doesn't depend
  on a whole client for two lookups.
- A change that only moves a dependency, so that code has to be added to
  rebuild what the old place had, isn't made. The dependency is already
  where it belongs (see
  [Sessions](../components/sessions/README.md), resolving after
  retrieving).
