# Formats (`src/format.d.ts`)

Formats work like keywords. A format definition (`{ uri, types, validate }`)
is stateless, and the JSON Schema media types get it from a dialect or the
options' `formats`. `types` is the JSON types it applies to, so `format`
passes other values without calling `validate`, as the spec says, and lint
can tell which types a format is for. Without it, a format applies to
every type. There's no `integer`, because the spec says a format applies
to data model types.

A dialect maps format names to definitions or URIs (`formats`) and says
whether `format` validates by default (`assertFormats`), which
`validateFormats` in the config overrides. When formats are validated, a
format the dialect doesn't have, or whose definition isn't in the config,
is an error when the schema is compiled. Otherwise `format` is only an
annotation, and any name is fine. draft-04–07 have their own `format`
keyword that ignores unknown formats, rather than a dialect option.

The lite formats (`src/formats/lite.js`) are every format JSON Schema
defines except `idn-hostname`, `idn-email`, and draft-07–2020-12's
`hostname`, which need large Unicode tables. The built-in dialects don't
use the list: each names its formats and brings definitions only for
others. v1 validates formats by default. `fullFormats`
(`src/formats/full.js`) has every format, for the config's `formats`. The
validators come from `@hyperjump/json-schema-formats`.

v1's `date-time` is RFC 9557's `date-time-ext`: RFC 3339's `date-time`
with optional time zone (`[Europe/London]`) and tag (`[u-ca=chinese]`)
suffixes. draft-04–2020-12 use RFC 3339's
(`src/formats/draft-2020-12/date-time.js`). The unprefixed format is the
latest spec's. The suffix is only checked for syntax, not against the IANA
time zone database.

v1's `hostname` is RFC 1123's, without the IDNA A-label rule that
draft-07–2020-12 add, so `ab--cd.example` is valid. draft-04 and draft-06
use it too, and it needs no Unicode data, so it's a lite format. The
A-label one (`src/formats/draft-2020-12/hostname.js`) is only in the full
formats.
