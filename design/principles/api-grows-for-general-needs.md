# The API grows for general needs

A public option, property, or field isn't added for one keyword, one
user, or one fact. One case is served by what's already there.

- A difference between dialects is a keyword of its own, not a dialect
  option or a `CheckContext` field (see
  [Built-in keywords](../components/built-in-dialects/built-in-keywords.md#patterns-and-the-u-flag)).
- A behavior one user wants and a plugin can provide stays a plugin, like
  keeping annotations from failing schemas (see
  [Annotations](../components/validation-api/annotations.md)).
- A fact about one keyword isn't a `Keyword` property, and how one thing
  is stored stays private: a registry entry's `stringified` marker isn't
  in `SchemaRegistryEntry`.
- A dependency doesn't get a release for one property.
- The same holds inside: a rare case doesn't get a mechanism of its own.
  Lint leaves out every schema applied through another resource with a
  dynamic anchor, not only those that read the dynamic scope, which would
  need what each reads followed through everything it applies. The
  resolver awaits `getDialect` instead of resolving in rounds, which would
  add machinery to remove one `await`.
