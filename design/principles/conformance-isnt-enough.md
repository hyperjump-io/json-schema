# Conformance alone doesn't justify a cost

Something the spec describes isn't worth complexity or speed if it's only
there to conform.

- There's no `keywordLocation` (the location that follows references). It
  cost every evaluation with plugins a string per keyword, plus steps
  recorded in the compiled schema, for something rarely useful. A plugin
  can build it from `beforeSchema` and `afterSchema` (see
  [Plugins](../components/kernel/plugins.md)).
