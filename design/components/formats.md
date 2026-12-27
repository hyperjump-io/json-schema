# Formats (`src/format.d.ts`)

Formats work like keywords: a definition is stateless, and the JSON
Schema media types get it from a dialect or the options' `formats`. When
formats are validated, a format whose definition isn't in the config is an
error when the schema is compiled.

An annotation is only the format's name, so `format`'s keyword URI has to
tell which format the name means. Every dialect has its own `format`
keyword, because no two define the same formats the same way. `hostname`
is RFC 1123's in v1 and adds the A-label rule in 2020-12, `email` is RFC
5322's in 2019-09 and RFC 5321's in 2020-12, and `uri-reference` is only a
name in draft-04. Some of the definitions are shared anyway: `email` is
checked by RFC 5321 in every dialect.

The ones for draft-04 through 2019-09 ignore unknown formats when formats
are validated, as those drafts say, rather than that being a dialect
option. In v1 and 2020-12, an unknown format is an error.

The built-in dialects don't use the lite list: each names its formats and
brings definitions only for others. The validators come from
`@hyperjump/json-schema-formats`.

`liteFormats` and `fullFormats` are exported from the main entry point. No
dialect uses `fullFormats`, so its Unicode data is only in bundles that
use it. Rejected: an entry point for each. The package has no side
effects, so a bundle leaves out what it doesn't use either way (197.0 kB
minified for a validator with 2020-12), and in Node.js, the lite formats
load the data too, because `@hyperjump/json-schema-formats` has one entry
point.

`date-time` is RFC 3339's in every dialect. A draft of v1 allowed RFC
9557's suffixes, but that was reverted
(https://github.com/json-schema-org/json-schema-spec/pull/1800). A leap
second is valid only if it's one the IERS published. v1 requires that.
The earlier drafts are ambiguous about it, and share the same check.

v1's `hostname` is RFC 1123's, without the IDNA A-label rule that
draft-07–2020-12 add, so `ab--cd.example` is valid. It needs no Unicode
data, so it's a lite format.
