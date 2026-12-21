# `invalid-format`

In `recommended`, as a warning.

A rule for instances. A value that isn't in the format its schema says it
is, like an `email` that isn't an email address. In 2019-09 and 2020-12,
`format` only annotates, so the value is still valid, and validation
doesn't tell you. This rule does.

Where `format` validates, in v1 and draft-04 through draft-07, or with the
`validateFormats` option, a value that isn't in its format is already a
validation error, so there's nothing for this rule to report.

Only formats your config defines are checked. Those are the formats the
dialect comes with, without `idn-hostname`, `idn-email`, and the full
`hostname` unless you load them (see
[Formats](../../guides/formats.md#which-formats-there-are)). A format
only applies to values of its type, so `42` isn't reported for `email`.

Only schemas the instance passes count. An invalid instance isn't
annotated, so this rule reports nothing until its errors are fixed. It has
no options.

## Examples

### Reported

#### A string that isn't an email address

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
    "email": { "type": "string", "format": "email" }
  }
}
```

```json instance
{ "email": "jason at example.com" }
```

> 'format' says this is email, but it isn't

### Not reported

#### A date

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
    "birthday": { "type": "string", "format": "date" }
  }
}
```

```json instance
{ "birthday": "1990-04-01" }
```

#### A value of another type

```json schema
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "properties": {
    "contact": { "format": "email" }
  }
}
```

```json instance
{ "contact": { "phone": "555-0100" } }
```
