# Optimizing with plugins

First recorded 2026-10-23.

The [prototype](README.md) evaluated with plugins and optimizations:
merged matching alone, and every optimization (`dropGroups` and merged
matching). Merged matching alone made the same hook calls as v2. With
every optimization, results, BASIC, and DETAILED were the same, and every
trace was a subsequence of the one without optimizations.

The BASIC plugin on every instance, against v2, in one noisy run: 0.75–1.02
times as fast with the kernel alone, and 0.93–1.21 with every
optimization.

- Hook calls have to nest, because output formats depend on it, so groups'
  subschemas can't be evaluated interleaved. Only matching is merged: one
  pass finds which groups' operations each property is for, and each group
  evaluates its matches between its own hooks.
- Merged matching was worth 7–25% on `package.json` and OpenAPI, and
  nothing where schemas rarely have more than one property group.
- Leaving out what BASIC can't see was worth about 5–15%.
- The BASIC plugin needed `explainsFailure` and `conditions` computed once
  in `KeywordInfo`, and a number as the state when there are no
  conditions, to go from 0.69–0.92 times v2 to 0.75–1.02.
- With hooks that do nothing, every optimization was 0.89–1.30 times v2.
