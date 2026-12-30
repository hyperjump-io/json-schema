# `unknown-keyword`

In `recommended`, as a warning.

A property of a schema that isn't a keyword in its dialect. It doesn't affect
which values are valid, so if you meant it to, the schema allows more than you
think.

Usually, it's one of these:

- A misspelled keyword. The message suggests a keyword when one is close.
- A keyword from another dialect, like `prefixItems` in draft-07 or
  `dependencies` in 2020-12. Use the keyword your dialect has for it, or change
  the schema's dialect. For a renamed or replaced keyword, the message suggests what
  your dialect has instead.
- A property that another tool reads, like `markdownDescription` in VS Code.
  List it in the `ignore` option.

Be careful with `definitions`. In 2019-09 and later, the keyword is `$defs`. If the
schema has the wrong one for its dialect, what's in it isn't checked, and a `$ref` to
something in it doesn't work, which
[`reference-without-target`](reference-without-target.md) reports.

The rule applies to every dialect that allows unknown keywords, which is
draft-04 through 2020-12 and custom dialects that allow them. In v1, an unknown
keyword is an error, whether this rule is on or not.

These aren't reported:

- Names that start with `x-`, which are for your own properties
- `$comment` in draft-04 and draft-06, which don't have it
- A property next to `$ref` in draft-04 through draft-07, which
  [`ignored-ref-siblings`](ignored-ref-siblings.md) reports

## Options

`ignore` lists the names of unknown keywords not to report.

```typescript
import unknownKeyword from "@hyperjump/json-schema/lint/rules/unknown-keyword";

const plugins = [[unknownKeyword, ["warn", { ignore: ["markdownDescription"] }]]];
```

## Examples

### Reported

#### A misspelled keyword

`name` can be missing, because nothing is required.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  },
  "requried": ["name"]
}
```

> 'requried' isn't a keyword in this dialect. Did you mean 'required'?

#### A keyword from another dialect

Draft-07 doesn't have `prefixItems`, so the items can be anything. In draft-07,
use an array in `items` instead.

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "array",
  "prefixItems": [
    { "type": "number" },
    { "type": "number" }
  ]
}
```

> 'prefixItems' isn't a keyword in this dialect. Did you mean 'items'?

#### `definitions` in 2020-12

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "definitions": {
    "address": { "type": "string" }
  }
}
```

> 'definitions' isn't a keyword in this dialect. Did you mean '$defs'?

#### A property for another tool

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "string",
  "markdownDescription": "The **full** name"
}
```

> 'markdownDescription' isn't a keyword in this dialect

### Not reported

#### A name that starts with `x-`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "string",
  "x-internal": true
}
```

#### A property next to `$ref` in draft-07

`$ref` replaces the whole schema, so `ignored-ref-siblings` reports `nullable`
instead.

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "address": { "$ref": "#/definitions/address", "nullable": true }
  },
  "definitions": {
    "address": { "type": "string" }
  }
}
```
