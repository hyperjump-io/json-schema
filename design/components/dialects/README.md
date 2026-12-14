# Dialects (`src/dialect.d.ts`)

- A dialect is one flat map of names to keyword URIs. The core has no
  vocabularies; they're only how `$vocabulary` builds a dialect.
- A dialect can't be a `file:` URI from any source
  (`file-uri-not-allowed`). A file is only found on one machine, and a
  server's media type parameter can't choose which local files are read.
  The resolver checks where it asks for a dialect: one check for every
  source.
- `$schema` is only allowed where a schema resource starts. Elsewhere,
  it's ignored with a message and the parent's dialect is used.
- `$schema` is read tolerantly in every dialect: normalized, without its
  fragment, so `HTTP://json-schema.org/draft-07/schema` finds draft-07.
  Lint reports it (`non-canonical-dialect-uri`, `invalid-dialect-uri`),
  because implementations that compare dialect URIs as strings only
  recognize the exact forms: draft-04 through draft-07 meta-schemas
  identify themselves with an empty fragment, and 2019-09 and 2020-12's
  don't. Before v1, `$schema` also names the meta-schema, where a fragment
  like `#/$defs/strict` is fine. In v1
  (`json-schema-org/json-schema-spec#1712`) it MUST be normalized and have
  no fragment.
- A keyword a config dialect names by URI must be defined, or
  `jsonSchemaConfig` throws, because nothing can define it later. A
  dialect from a meta-schema can name an undefined keyword; a schema using
  it gets `unsupported-keyword`.

- Names starting with `x-` are reserved for schema authors in every
  dialect. They never collide with a keyword, so they must never assert.

## The options

- Dialects, keywords, formats, and vocabularies are `jsonSchemaConfig`'s
  options and can't change, so nothing cached from a definition goes
  stale. Rejected: methods that change them (`addDialect`,
  `removeDialect`), because a schema resolved before a change doesn't see
  it.
- The options are read once into frozen tables. Rejected: keeping the
  caller's lists, so changing one would change what the config says but
  not what it does.
- No default dialect, even with only one, because adding a second would
  change how schemas without `$schema` are read.
- A config dialect isn't plain data, and nothing needs it to be: compiled
  schemas don't serialize dialects, and dialects from meta-schemas are
  built with URIs.

## Contents

- [Default dialects](default-dialects.md)
- [Vocabularies](vocabularies.md)
- [Dialects from meta-schemas](from-meta-schemas.md)
- [Formats](../formats.md)
