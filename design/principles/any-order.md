# Nothing has to happen in a particular order

Setting things up and calling them works in any order. Nothing has to be
set before something else is used, or added after something else.

- `validator` passes the instrumented evaluator to each evaluation,
  instead of setting it on the compiled schema, where an evaluation before
  it was set would throw (see
  [Validation API](../components/validation-api/README.md)).
- A config's media types are in the order they need, so JRef isn't put
  after them by hand (see
  [JSON Schema as a media type](../components/api/json-schema-media-type.md)).
- Definitions are registered, which doesn't depend on order, and a
  keyword replaced through the options stays replaced whatever order
  dialects bring theirs (see
  [Built-in dialects](../components/built-in-dialects/README.md)).
  Features added to a `Hyperjump` one at a time would share state and
  depend on the order they're added.
- Configuration comments are applied by each rule, not by a plugin that
  must run after every rule. `.hyperjumprc` rules are added after the CLI
  processor's plugins, so such a plugin would run first and see nothing
  (see [Configuration comments](../components/lint/configuration-comments.md)).
