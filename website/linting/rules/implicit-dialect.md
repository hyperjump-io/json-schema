# `implicit-dialect`

In `recommended`, as a warning.

A root schema without `$schema` whose dialect came from somewhere else:
the `dialectUri` option of `jsonSchemaResolve`, which can come from a
`schema` media type parameter, or the `defaultDialects` config. Other
tools won't know the dialect, or they'll assume a different one, and so
will this tool if the schema's loaded differently. Every spec from
draft-06 on says `$schema` SHOULD be in the root schema. Draft-04 doesn't
say, but the same problem applies.

If a root schema has no `$schema` and its dialect can't be determined, the
resolver reports an error instead.

It applies when a schema's dialect comes from a registry entry's
`dialectUri`, the `defaultDialects` config, or a media type parameter.

A boolean root schema can't have `$schema`, so it isn't reported. Neither
is a draft-04–07 root with `$ref`, because the resolver doesn't give that
document a dialect. It has no options.

## Examples

### Reported

#### A dialect from how it was loaded

With `defaultDialects` giving its URL `https://json-schema.org/draft/2020-12/schema`:

```json dialect=https://json-schema.org/draft/2020-12/schema
{
  "type": "string"
}
```

> The schema doesn't declare its dialect, so it's 'https://json-schema.org/draft/2020-12/schema' only because of how it was loaded. Add '"$schema": "https://json-schema.org/draft/2020-12/schema"' so other tools read it the same way.

### Not reported

#### With `$schema`

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "string"
}
```

#### An embedded resource without `$schema`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$defs": {
    "foo": { "$id": "https://example.com/foo" }
  }
}
```
