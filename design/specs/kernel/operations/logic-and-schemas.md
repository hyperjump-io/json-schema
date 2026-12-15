# Logic and schemas

| Operation | Applies to | Passes when | Marks |
| --- | --- | --- | --- |
| `{ op: "pass" }` | – | always | – |
| `{ op: "fail" }` | everything | never | – |
| `{ op: "all", of: Expression[] }` | everything | every one passes | every one's |
| `{ op: "any", of: Expression[] }` | everything | at least one passes | the passing ones' |
| `{ op: "one", of: Expression[] }` | everything | exactly one passes | the passing one's |
| `{ op: "not", of: Expression }` | everything | it fails | – |
| `{ op: "cases", cases: [Expression, Expression \| null][], otherwise: Expression \| null }` | everything | see below | the condition's and branch's that applied |
| `{ op: "typeSwitch", cases: { [type: JsonTypeName]?: Expression }, otherwise: Expression }` | everything | the branch for the instance's type passes | the branch's that applied |
| `{ op: "propertySwitch", name: string, cases: [Scalar, Expression][], other: Expression, absent: Expression, unparsed: Expression }` | object | see below | the branch's that applied |
| `{ op: "keySwitch", cases: [string, Expression][], none: Expression, unparsed: Expression }` | object | see below | the branch's that applied |
| `{ op: "apply", schema: Handle }` | everything | the schema passes | the schema's |
| `{ op: "inline", schema: Handle, keywords: KeywordGroup[] }` | everything | every group passes | every group's |
| `{ op: "dynamicApply", anchor: string, fallback: Handle \| null }` | everything | see below | the applied schema's |

- `apply`, `dynamicApply`, and `inline` explain their failures (`inline`
  because its groups report their own). `all` does if every one of its
  expressions does (`required` lowers to an `all` that doesn't); `cases`
  and the switches do if the branch evaluated does, which `explainsFailure`
  says is unknown (`undefined`) when some branches do and some don't. `any`
  and `one` of one
  expression do, because "none passed" is then just "it failed", so `any`
  of one can be the one in normal form.
- **`typeSwitch`** applies the branch for the instance's JSON type (an
  integer is a `number`), or `otherwise`. It passes an instance that
  couldn't be parsed, as every schema does.
  **`propertySwitch`** applies the branch for the value of property
  `name`: the first case whose value equals it (`1` equals `1.0`), `other`
  if none does (so any object or array value), `absent` if there's no such
  property, or `unparsed` if its value couldn't be parsed.
  **`keySwitch`** applies the branch of the first case whose property the
  object has with a parsed value, `none` if it has none of them, or
  `unparsed` if all it has are unparsed.
  The switches are `cases` an evaluator can look up instead of testing
  each condition. They aren't lowered from keywords: the optimizer makes
  them (see [Optimizer](../optimizer.md)). An unparsed property value would
  equal every value and pass every schema, so it gets its own branch, which
  the optimizer makes what the switch replaced, errors included.
- **`cases`**: the first case whose condition passes applies its branch
  (`null` passes); if none passes, `otherwise` does (`null` passes). A
  failing condition isn't an error: the output formats drop its errors,
  found from the operation, not from the `if` and `conditional` keyword
  URIs. `if`/`then`/`else`, v1's `conditional`, `dependentSchemas`,
  `dependentRequired`, and `propertyDependencies` lower to it.
- **A condition has to say its type.** An operation passes instances it
  doesn't apply to, so `cases([[hasProperty(name), S]], null)` would apply
  `S` to every string and array. A condition about properties is
  `all(typeIs(["object"]), hasProperty(name))`, as `dependentSchemas`
  lowers. User-defined keywords have to do the same.
- **`any`, `one`**: without plugins, annotations, or a reader of what's
  evaluated, `any` can stop at the first that passes and `one` at the
  second.
- **`inline`** evaluates the keyword groups of `schema` as groups of the
  schema it's in: each gets its own hooks, nested in the `inline`'s group,
  and `schema`'s own hooks aren't called. The optimizer makes it from an
  `apply` (see [Optimizer](../optimizer.md)); it isn't lowered from
  keywords.
- **`dynamicApply`** applies the outermost schema in the dynamic scope with
  dynamic anchor `anchor`, else `fallback`, else it's an error (v1's
  `$dynamicRef` with no anchor in scope). It has no dialect rules:
  2020-12's bookending and 2019-09's `$recursiveAnchor` decide from the
  target resource's dynamic anchors, known when lowering, whether a
  reference uses the dynamic scope at all. A reference that doesn't is a
  plain `apply`.
