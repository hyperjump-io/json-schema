# Arrays

| Operation | Applies to | Passes when | Marks |
| --- | --- | --- | --- |
| `{ op: "itemCount", min?: number, max?: number }` | array | the number of items is within the limits | – |
| `{ op: "uniqueItems" }` | array | no two items are equal | – |
| `{ op: "item", index: number, of: Expression }` | array | there's no such item, or it passes | the index, if it passes |
| `{ op: "eachItem", from: number, of: Expression }` | array | every item from `from` on passes | each index it passes |
| `{ op: "eachItem", unevaluated: true, of: Expression }` | array | every item not marked yet passes | each index it passes |
| `{ op: "contains", of: Expression, min: number, max: number \| null, marks?: false }` | array | the number of items that pass is within the limits | each index that passes, unless `marks` is `false` |
| `{ op: "itemSequence", pattern: ItemPattern }` | array | the items, in order, match the pattern | every index, if it passes |

- `item` and `eachItem` explain their failures if what they apply to the
  item does, like a schema. They evaluate items, which are children. With
  an operation that doesn't, like `typeIs`, nothing else reports the
  failure, so the keyword does.
- **`contains`** with `marks: false` is 2019-09's, where `unevaluatedItems`
  doesn't read `contains`. It's a flag on the operation because counting
  is the same and only what's marked differs. Whatever asks what
  `contains` marks reads it: the evaluators, `static-unevaluated`, and
  lint's evaluator, effect, and redundant schemas. Rejected: lowering it to
  `not` of `not` of `contains`, which marks nothing because `not` doesn't,
  but plugins and output would see two `not`s that aren't in the schema.
- **`itemSequence`** is v1's `itemPattern`. `ItemPattern` is a regular
  expression over item expressions: `{ item: Expression }`,
  `{ sequence: ItemPattern[] }`, `{ either: ItemPattern[] }`, and
  `{ repeat: ItemPattern, min: 0 | 1, max: 1 | null }` for `?`, `*`, and
  `+`. Lowering builds this tree, and the kernel builds the automaton
  `itemPattern` built in `compile` before the kernel.
