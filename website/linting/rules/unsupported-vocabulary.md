# `unsupported-vocabulary`

In `recommended`, as a warning.

A `$vocabulary` that requires a vocabulary that isn't in your configuration. The
meta-schema still works as a schema, so you can validate with it, but a schema that uses
it as its `$schema` is an error.

It's usually one of these:

- **A mistake in the vocabulary's URI:** correct it. 2019-09 and 2020-12 have different
  URIs for their vocabularies.
- **A vocabulary of your own:** add it to the
  [`vocabularies` option](../../guides/dialects.md#custom-dialects) with its keywords.
- **A vocabulary that schemas can work without:** change its value to `false`, which makes
  it optional. The keywords it defines are then unknown keywords.

These aren't reported:

- **An optional vocabulary:** its value is `false`, so the dialect works without it.
- **The meta-schema of a dialect in your configuration:** if the dialect is in the
  `dialects` option, it doesn't come from the meta-schema's `$vocabulary`.
- **`$vocabulary` anywhere but the root of the document:** it doesn't define a dialect
  there. [`misplaced-vocabulary`](misplaced-vocabulary.md) reports it in a subschema.

The rule applies to 2019-09, 2020-12, and
[custom dialects](../../extending/dialects.md) that have `$vocabulary`. It has no
options.

## Examples

### Reported

#### A vocabulary that isn't in the configuration

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://example.com/meta-schema",
  "$vocabulary": {
    "https://json-schema.org/draft/2020-12/vocab/core": true,
    "https://json-schema.org/draft/2020-12/vocab/validation": true,
    "https://example.com/vocab/units": true
  },
  "$dynamicAnchor": "meta",
  "$ref": "https://json-schema.org/draft/2020-12/schema"
}
```

> The dialect can't be used, because the 'https://example.com/vocab/units' vocabulary isn't supported

### Not reported

#### An optional vocabulary

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://example.com/meta-schema",
  "$vocabulary": {
    "https://json-schema.org/draft/2020-12/vocab/core": true,
    "https://json-schema.org/draft/2020-12/vocab/validation": true,
    "https://example.com/vocab/units": false
  },
  "$dynamicAnchor": "meta",
  "$ref": "https://json-schema.org/draft/2020-12/schema"
}
```
