# Configuration comments

A configuration comment turns rules off, or back on, for part of a schema.
Use one for an exception you've decided is fine. The rule keeps checking
everywhere else.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "legacy": {
      "$comment": "json-schema-lint-disable keyword-without-type",
      "properties": { "id": { "type": "string" } }
    }
  }
}
```

## How they work

- A `$comment` that starts with `json-schema-lint-disable` turns rules off
  for the schema it's in and every schema inside it.
- `json-schema-lint-enable` turns them back on.
- Name the rules after it, separated by spaces. If you don't name any, it
  applies to every rule.
- When nested schemas both have a comment for a rule, the innermost one
  wins.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$comment": "json-schema-lint-disable missing-sibling",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "address": {
      "$comment": "json-schema-lint-enable missing-sibling",
      "type": "object",
      "properties": {
        "street": { "type": "string" },
        "postalCode": { "type": "string" }
      },
      "then": { "required": ["postalCode"] }
    }
  },
  "then": { "required": ["address"] }
}
```

Here, the `then` at the root isn't reported, but the one in `address` is.

Configuration comments work in every dialect, even draft-04 and draft-06,
which don't have `$comment`. Validation in those dialects ignores
`$comment` like any other unknown keyword, so adding one is safe. They also work next to
a `$ref` in draft-04 through draft-07, where validation ignores everything but the
`$ref`.

You can't turn off problems that make a schema invalid, though.

## Mistakes in comments

If a comment names a rule that isn't configured, the linter reports it as
`unknown-rule`. A misspelled directive, like `json-schema-lint-disabel`,
is reported as `unknown-directive`. Both are warnings, so a comment that
does nothing doesn't go unnoticed.
