# `impossible-value`

In `recommended`, as a warning.

A `const` value or a value in `enum` that's never valid, because another
keyword that applies to it rejects it. For `const`, that means nothing is valid.
Either the value or the other keyword is wrong.

Often, it's one of these:

- A value that's quoted when it shouldn't be, like `"1"` next to
  `type: "integer"`. Remove the quotes.
- A `null` in `enum` when `type` doesn't include `"null"`. Add `"null"` to
  `type` if you want to allow it, or remove it from `enum` if you don't.
- A value that breaks a limit or a `pattern`, like `5` in `enum: [10, 5]` next
  to `multipleOf: 2`.

Each value is reported once. If more than one keyword rejects it, the message
lists all of them. Keywords that apply schemas are checked too, like
`properties`, `anyOf`, and `$ref`. If the result depends on a reference that
can't be followed, the value isn't reported.

It also reports a `const` or `enum` in `allOf` or behind a `$ref` when
something else that has to pass rejects every one of its values, because
nothing is valid. An `enum` like that with only some values rejected isn't
reported, because narrowing down a shared `enum` is fine.

Each schema in `anyOf` and `oneOf` is checked too, together with what has to
pass alongside it. If one has a `const` or `enum` and the other rejects every
one of its values, that schema never matches, even though others might. The
message says which schema it is, like `'anyOf/0'` for the first one in `anyOf`.

The rule applies to every dialect, but draft-04 doesn't have `const`. It has no
options.

## Examples

### Reported

#### `null` that `type` doesn't allow

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "string",
  "enum": ["low", "high", null]
}
```

> This value is null, which 'type' doesn't allow, so it's never valid

#### Quoted numbers

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "integer",
  "enum": ["1", 2, "3"]
}
```

> This value is a string, which 'type' doesn't allow, so it's never valid
>
> This value is a string, which 'type' doesn't allow, so it's never valid

#### A number that isn't an integer

A number like `1.0` is an integer, but `1.5` isn't.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "integer",
  "enum": [1, 1.5]
}
```

> This value is a number that isn't an integer, which 'type' doesn't allow, so it's never valid

#### A `const` value

No `version` is valid, because it has to be both a string and the number `2`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "version": { "type": "string", "const": 2 }
  }
}
```

> The 'const' value is a number, which 'type' doesn't allow, so nothing is valid

#### A value that breaks a limit

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "enum": [10, 5],
  "multipleOf": 2
}
```

> 'multipleOf' rejects this value, so it's never valid

#### More than one keyword

The code `"us"` is too short, and it isn't in uppercase.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "enum": ["USA", "us"],
  "minLength": 3,
  "pattern": "^[A-Z]+$"
}
```

> 'minLength' and 'pattern' reject this value, so it's never valid

#### `enum`s in `allOf` with no values in common

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "allOf": [
    { "enum": ["pending", "shipped"] },
    { "enum": ["delivered", "returned"] }
  ]
}
```

> 'enum' in 'allOf' rejects every value of 'enum' in 'allOf', so nothing is valid

#### A schema in `oneOf` with a value that isn't allowed

`"cancelled"` isn't one of the values `enum` allows, so the second schema never
matches.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "enum": ["pending", "shipped"],
  "oneOf": [
    { "const": "pending", "title": "Not sent yet" },
    { "const": "cancelled", "title": "Never sent" }
  ]
}
```

> 'oneOf' rejects this value, so it's never valid
>
> 'enum' rejects the value of 'const' in 'oneOf/1', so 'oneOf/1' never matches

### Not reported

#### `type` that allows every value

The `type` isn't needed, because `enum` already says which values are valid.
[`type-implied-by-const-or-enum`](type-implied-by-const-or-enum.md) reports
that.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": ["string", "null"],
  "enum": ["low", "high", null]
}
```

#### `enum`s in `allOf` with a value in common

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "allOf": [
    { "enum": ["pending", "shipped"] },
    { "enum": ["shipped", "delivered"] }
  ]
}
```
