# `dispatch.js`

What it does is in its JSDoc. It runs with plugins too
([Optimizer](../../../specs/kernel/optimizer.md)), and takes about 4 ms
on `package.json`.

Dispatching by tag is what keeps a nested tagged union linear: with hooks
that do nothing, 10 tree-sitter grammars went from 18.5 s to 8.4 ms. In
SchemaStore, about 790 unions in about 230 schemas can be dispatched by
tag and not by type.

- **By type.** A `typeIs` for an `any` of type-only schemas made
  `tsconfig.json` 1.08–1.12 times as fast. A `typeSwitch` for a `one` was
  4–15% faster on `package.json` (662 of its 697 `oneOf`s). For `any`,
  the gain was about the noise, and nothing was slower.
- **By tag.** A value that couldn't be parsed gets the union as it was
  (see [Mistakes aren't silent](../../../principles/mistakes-arent-silent.md)).
  Letting it pass could also make an enclosing `oneOf` or `not` fail.
- **A tag none of them requires** costs one more lookup. The
  `ansible-meta` schema (45 platforms, each with a `const` `name`) took
  0.41 times as long (FLAG).
- **By value and nullable switches, only in `fast`.** With the two,
  `biome` (2,102 unions of constants) took 0.595 times as long. A
  nullable switch isn't made if anything reads marks or the dynamic
  scope.
