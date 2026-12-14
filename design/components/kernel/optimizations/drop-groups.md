# `drop-groups.js`

Plugins mode only. Keyword groups with no effect the plugins can see are
left out, so they have no hook calls: `annotate` when no plugin has an
`annotation` hook and nothing is annotated. For BASIC, that was worth
about 5–15% in a prototype. Without plugins, the evaluators leave out
`pass` and `annotate` groups with no effect as they build them, rather
than this pass copying them: `fast.js` skips annotations anyway, and
copying cost 2.1 ms on `package.json`. In FLAG, leaving out keywords
that always pass (`description`, `default`, `title`, unknown keywords),
which are most calls in real schemas, saves 5–15%.
