# Schemas and keyword groups

A compiled schema's types are in `src/kernel/kernel.d.ts`.

- A schema passes if every keyword group passes. Without plugins or
  annotations, evaluation stops at the first failure.
- With plugins, the optimizer can merge across groups only if it keeps a
  source map (see [Optimizer](optimizer.md)).
- **Plugins** see a tree of hook calls: each schema and keyword group with
  its result and its parent's state. Everything between a group's
  `beforeKeyword` and `afterKeyword` is that group's, and output formats
  depend on it. BASIC's state for a keyword is where its errors start in
  one list. BASIC cuts the list back there when the keyword passes, so two
  groups' subschemas can't be evaluated interleaved. Within a group, the
  order of its subschemas isn't guaranteed, and output formats don't sort
  their errors.
- **Sources** don't say which field of an operation each one set. Lint
  works that out by lowering again (see
  [Lowering for lint](lowering-for-lint.md)).
- **Order.** A group whose expression has an `unevaluated` selector is
  evaluated after the groups that don't. Otherwise groups are in document
  order.
- **Versioning.** `restore` rejects any `kernel` version but its own. The
  version goes up when an operation's meaning changes. `reads` is derived
  from the expressions, so it isn't part of the version.
