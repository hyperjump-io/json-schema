# One way to do each thing

When something can be done, a second way to do it isn't added: no
alias, wrapper, overload, or method form of a function. A second way
would only forward to the first.

- A session is `new Hyperjump(config)`, not also `session()`.
- `browse`, `getDialect`, and `annotation` are functions, not also
  session methods that forward to them.
- The definition tables on a config are read directly, not through `has`
  and `get` methods or `getKeyword(config, uri)`.
- An operation takes options and makes its own session; it doesn't also
  take a session (see [Validation API](../components/validation-api/README.md)).
- A registry's type comes from the config it's made for, not also from a
  `registryFor(config)` that does nothing at runtime.
- Lint rules are configured only as plugins, not also through a CLI
  setting.
