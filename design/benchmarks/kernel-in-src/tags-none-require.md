# Tags none of them require

First recorded 2026-10-26.

After [Object loops](object-loops.md), v2 was slowest in
`jsonschema-benchmark` on ansible-lint's `meta.json` (9.2 times corvus).
64% of the time was `galaxy_info.platforms`: an `anyOf` of 45 platforms,
each with a `const` for `name`, and none requiring `name`. An object
without `name` can pass every one, so `bestTag` didn't take the tag, and
the most common platform is the 41st.

When no tag leaves fewer than all of them in every case, `bestTag` takes
the tag that leaves the fewest when an object has the property. The case
without it is the union as it was, not dispatched again, which would take
the same tag. The whole schema went from 362 to 149 µs a run (corvus: 40).

`ab.ts`, B/A against HEAD, on the five corpora it changes:

| | FLAG | Hooks that do nothing | `validateJson` |
| --- | --- | --- | --- |
| ansible-meta | 0.410 | 0.104 | 0.426 |
| cmake-presets | 0.776 | 0.129 | 0.373 |
| lazygit | 0.998–1.010 | 1.010 | 0.998 |
| ui5-manifest | 0.994 | 1.026–1.031 | 0.987 |
| OpenAPI 3.0 (`Parameter`) | 0.992 | 0.989 | 0.986 |

ui5-manifest's hooks number is the JIT's feedback from the switch: the two
instances that reach it were 0.994 alone. On 44,000 mutants, results were
the same and every BASIC error was one reported before. BASIC errors went
from 88,635 to 12,823 on ansible-meta and 183,386 to 39,566 on
cmake-presets.
