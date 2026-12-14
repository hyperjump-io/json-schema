# Output formats

- Output formats are values exported from `@hyperjump/json-schema`
  (`FLAG`, `BASIC`, `DETAILED`, in `src/output/`) and passed as `output`.
  They aren't a separate entry point, because bundlers drop unused named
  exports either way. A format is an `OutputFormat<R>`, a function that
  returns a plugin and an `output(valid, syntaxErrors)` function for each
  evaluation, so every format can include syntax errors. `R` is its
  result, so `validate`'s return type comes from the format, and a custom
  format is typed the same way.
- FLAG is the default. The validator recognizes it and runs the fast
  closures without calling it, so it allocates nothing, and code that
  only uses FLAG never imports BASIC or DETAILED.
- Rejected: formats registered by name and typed by augmenting an
  `OutputFormats` interface. Every registered format stays in a bundle, a
  custom one needs declaration merging, and FLAG can't be replaced.
- Without user plugins, the format's plugin only runs on a second
  evaluation if the fast one fails, so valid instances never pay for
  error collection. On the real-world corpora, errors cost at most about
  1.2 times FLAG.
- BASIC doesn't give an error of its own to a keyword whose failure its
  subschemas' fully explain (`KeywordInfo.explainsFailure`), and BASIC
  and DETAILED don't report a failing condition's errors
  (`KeywordInfo.conditions`), so they don't recognize any keyword by
  URI.
- The built-in formats' errors don't have messages. Explaining errors is
  left to other formats, such as `json-schema-errors`, so messages aren't
  part of the keyword interface.
- BASIC and DETAILED collect errors in one list per evaluation. A
  schema's or keyword's plugin state is where its errors start, so
  nothing is allocated until something fails, and a passing one cuts the
  list back, only when it's longer: setting an array's length is slow
  even when it doesn't change. BASIC's plugin costs about the same as
  hooks that do nothing. Rejected: writing out the check that cuts the
  list back instead of calling a method. It saved 3–5% on
  `tsconfig.json` and 0–2% on OpenAPI, not worth repeating in four
  places.
- Errors are created when a keyword fails, even though most are dropped
  when their branch passes. Rejected: creating only the ones that are
  kept. An error is a small object now that locations are cheap to read,
  and not creating error objects at all was only 0–3% faster.
- BASIC and DETAILED say a `file:` location relative to the working
  directory when the output is made (see
  [Local paths in messages and output](../file-uris.md)).
- Output formats can share utility functions, but not a base class. Each
  format's plugin has all of its own hooks, so it reads on its own and
  can change without affecting the others.
