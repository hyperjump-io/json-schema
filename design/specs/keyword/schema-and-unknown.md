# `$schema` and unknown keywords

`$schema` and unknown keywords are part of every dialect. The resolver maps
`$schema` by name, and any name the dialect doesn't define is unknown.
`jsonSchemaConfig` adds both to every set of definitions; otherwise
they're ordinary keywords. The unknown keyword can be replaced.

- The core looks up an unknown keyword's definition by its `keywordUri`
  without the fragment and passes the name as
  `context.keywordName`.
- `$schema` has no check. The resolver reads it to find the dialect and
  reports what's wrong with it then.
