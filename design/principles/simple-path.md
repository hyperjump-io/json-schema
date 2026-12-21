# The simple path needs nothing extra

The common case, like validating one instance against one schema, needs
no setup beyond a config, and it's checked as well as anything else.

- An operation makes its own session, so session lifetime isn't every
  user's problem, even for one validation (see
  [Validation API](../components/validation-api/README.md)).
- A schema given as a value is type-checked against the config without a
  type argument on each call (see
  [Schema types](../components/schema-types.md)).
- A config has a registry, so a call doesn't pass its meta-schemas (see
  [Registries](../components/registries/README.md)).
- A config's media types are made for it, so the first thing a user
  writes isn't a list of media type plugins (see
  [JSON Schema as a media type](../components/api/json-schema-media-type.md)).
