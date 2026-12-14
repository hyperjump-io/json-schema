# Vocabularies

- `$vocabulary` (removed in v1) is supported for 2019-09 and 2020-12, and
  the core doesn't know about it. The keyword
  (`src/keywords/vocabulary.js`) merges the vocabularies it lists into one
  dialect. A vocabulary URI that isn't an IRI fails the keyword's `check`
  and is skipped, so the rest of the dialect is still built.
- Vocabularies are definitions, so they're in the config. Every dialect
  with `$vocabulary` sees every vocabulary, because `$vocabulary` means
  the same in both and their URIs don't overlap.
- `ResolveContext.vocabulary` keeps the keyword stateless. Rejected: the
  whole config in the context, when finding a vocabulary is all a keyword
  needs it for. Rejected: `addVocabulary(config, uri, vocabulary)`,
  replacing the keyword with one that knows it too. With definitions only
  in the config, that's a keyword factory in `keywords`, and two libraries
  adding vocabularies would have to chain each other's.
