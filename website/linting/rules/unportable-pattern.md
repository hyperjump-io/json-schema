# `unportable-pattern`

In `recommended`, as a warning.

A regular expression, in `pattern` or `patternProperties`, with syntax that some regular
expression engines don't support. JSON Schema uses JavaScript's regular expressions, but
many implementations use the engine of the language they're written in. In one of those,
your schema might not work, or the pattern might match something else.

| Syntax | For example | Not supported in |
| --- | --- | --- |
| Lookahead and lookbehind | `(?=a)`, `(?<!a)` | Go, Rust |
| Backreferences | `\1`, `\k<year>` | Go, Rust |
| Named groups | `(?<year>\d{4})` | Python |
| Unicode properties | `\p{L}` | Python |
| Unicode escapes | `\u00e9`, `\u{1F600}` | Go, PCRE (used by PHP) |
| Control character escapes | `\cJ` | Go, Python |
| An unescaped `[`, or `&&`, in a character class | `[[(]`, `[a&&b]` | Java, Rust |
| `--` or `~~` in a character class | `[+--]`, `[a~~b]` | Rust |
| An empty character class | `[]`, `[^]` | Java, PCRE, Python |
| `\0`, or `\b` in a character class | `\0`, `[\b]` | Java |
| More than 1,000 repetitions | `a{2000}` | Go |

A pattern that's only valid without the `u` flag, like `\&`, is reported too. The
specification recommends the flag, and a pattern like that is an error in implementations
that use it.

To fix it, write the pattern another way:

- **Lookaheads:** move each condition to a `pattern` of its own in `allOf`. For a negative
  lookahead, use `not`.
- **Named groups:** remove the name, because nothing in a schema uses it.
- **Escapes:** write the character itself, like `é`, or escape it in JSON, like `"\u00e9"`.
  For `[` in a character class, use `\[`.

Sometimes there's no other way, like for `\p{L}`, which matches a letter in any language.
If everything that uses your schema supports the syntax, turn the rule off.

The rule applies to every dialect. In v1, a pattern that's only valid without the `u` flag
is an error, so the rule doesn't report it.

## Options

`reportDifferences` also reports syntax that every engine supports, but that can match
differently. It's `false` by default, because most patterns with this syntax work well
enough everywhere.

```typescript
import unportablePattern from "@hyperjump/json-schema/lint/rules/unportable-pattern";

const plugins = [[unportablePattern, ["warn", { reportDifferences: true }]]];
```

| Syntax | The difference | Use instead |
| --- | --- | --- |
| `\d`, `\D` | Matches digits in every script in Python and Rust, like `٣` | `[0-9]` |
| `\w`, `\W` | Matches letters in every script in Python and Rust, like `é` | `[A-Za-z0-9_]` |
| `\b`, `\B` | Depends on what `\w` matches | The characters that can come before or after |
| `\s`, `\S` | Matches only ASCII spaces in Go and Java | `[ \t\r\n]` |
| `\v` | Matches any line break in Java and PCRE | `\x0B` |
| `.` | Doesn't match the same line breaks in every engine | `[^\r\n]` |

`$` isn't reported, even though it also matches before a line break at the end of the string
in Python and Java. The specification recommends it, and nothing else works everywhere.

## Examples

### Reported

#### A lookahead

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "string",
  "pattern": "^(?=.*[0-9])(?=.*[a-z]).+$"
}
```

> 'pattern' uses a lookahead, which some regular expression engines don't support

#### A pattern in `patternProperties`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "patternProperties": {
    "^\\p{Lu}": { "type": "string" }
  }
}
```

> This pattern uses a Unicode property, which some regular expression engines don't support

#### A pattern that's only valid without the `u` flag

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "string",
  "pattern": "^[a-z]+\\@example\\.com$"
}
```

> 'pattern' is only valid without the 'u' flag, which some regular expression engines need

### Not reported

#### A `pattern` for each condition

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "string",
  "allOf": [
    { "pattern": "[0-9]" },
    { "pattern": "[a-z]" }
  ]
}
```

#### Syntax that can match differently

`\d` isn't reported unless you turn on `reportDifferences`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "string",
  "pattern": "^\\d{5}$"
}
```
