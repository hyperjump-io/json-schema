# Formats (`src/format.d.ts`)

Formats work like keywords: a definition is stateless, and the JSON
Schema media types get it from a dialect or the options' `formats`. When
formats are validated, a format the dialect doesn't have, or whose
definition isn't in the config, is an error when the schema is compiled.
draft-04–07 have their own `format` keyword that ignores unknown formats,
rather than a dialect option.

The built-in dialects don't use the lite list: each names its formats and
brings definitions only for others. The validators come from
`@hyperjump/json-schema-formats`.

v1's `date-time` is RFC 9557's `date-time-ext`. draft-04–2020-12 use
RFC 3339's (`src/formats/draft-2020-12/date-time.js`). The unprefixed
format is the latest spec's. The suffix is only checked for syntax, not
against the IANA time zone database.

v1's `hostname` is RFC 1123's, without the IDNA A-label rule that
draft-07–2020-12 add, so `ab--cd.example` is valid. It needs no Unicode
data, so it's a lite format.
