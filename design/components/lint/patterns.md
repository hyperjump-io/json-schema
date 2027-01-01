# Portable patterns (`src/lint/pattern-syntax.js`)

`unportable-pattern` reports syntax that a common engine doesn't support, or
where it means something else. `patternSyntax` finds it.

- The specs say schema authors SHOULD only use characters, simple character
  classes, quantifiers, `^`, `$`, groups, and `|`. Rejected: reporting
  everything else. It would report what works everywhere, like `(?:a)` and
  `\n`.
- What works everywhere but can match differently, like `\d`, is only
  reported with `reportDifferences`, because it's common: 28 of the 172
  patterns in the benchmark schemas have `\d`, `\w`, or `\s`.
- `$` isn't reported even then. It matches before a final newline in Python
  and Java, but it's one the specs recommend, and nothing that replaces it
  works everywhere.
- It's a scanner of its own, without a dependency. The pattern is known to be
  valid with the `u` flag, so the scanner only recognizes syntax.
- A pattern that's only valid without the flag is only reported for that.
  Without the flag, the same syntax can mean something else, like `\1`, which
  is an octal escape if there's no group.
- Python is its built-in `re`, Java is `java.util.regex`, Go is `regexp`, and
  Rust is the `regex` crate. What Python 3, Java, and PCRE2 support was tested,
  and what Go and Rust support is from their documentation.
