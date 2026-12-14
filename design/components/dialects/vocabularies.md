# Vocabularies

- `$vocabulary` (removed in v1) is supported for 2019-09 and 2020-12, and
  the core doesn't know about it. The keyword
  (`src/keywords/vocabulary.js`) finds the vocabularies it lists with
  `vocabulary(uri)` in its resolve context and merges them into one
  dialect, unknown keywords as annotations. Formats assert if any listed
  vocabulary says so (2020-12's format-assertion vocabulary). An unknown
  required vocabulary makes the meta-schema unusable, reported on its URI.
  A vocabulary URI that isn't an IRI fails the keyword's `check` and is
  skipped, so the rest of the dialect is still built.
- Vocabularies (`{ keywords, formats, assertFormats }`) are definitions,
  so they're in the config: 2019-09 and 2020-12 carry theirs, and the
  config's `vocabularies` adds more by URI, replacing a dialect's with the
  same URI. Every dialect with `$vocabulary` sees every vocabulary,
  because `$vocabulary` means the same in both and their URIs don't
  overlap.
- `ResolveContext.vocabulary` keeps the keyword stateless. Rejected: the
  whole config in the context, when finding a vocabulary is all a keyword
  needs it for. Rejected: `addVocabulary(config, uri, vocabulary)`,
  replacing the keyword with one that knows it too. With definitions only
  in the config, that's a keyword factory in `keywords`, and two libraries
  adding vocabularies would have to chain each other's.
