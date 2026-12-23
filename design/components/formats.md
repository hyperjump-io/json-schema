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

`date-time` is RFC 3339's in every dialect. A draft of v1 allowed RFC
9557's suffixes, but that was reverted
(https://github.com/json-schema-org/json-schema-spec/pull/1800). A leap
second is valid only if it's one the IERS published. v1 requires that.
The earlier drafts are ambiguous about it, and share the same check.

v1's `hostname` is RFC 1123's, without the IDNA A-label rule that
draft-07–2020-12 add, so `ab--cd.example` is valid. It needs no Unicode
data, so it's a lite format.
