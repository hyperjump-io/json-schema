# Evaluators

- `fast.js` evaluates plain values without plugins or annotations
  (FLAG `validate`, the most common call), written for plain values, not
  through `InstanceOps`. Sharing one implementation made call sites
  polymorphic, and plain-value closures were 1.06–1.23 times faster on
  real schemas ([the benchmarks](../../benchmarks/README.md)).
- `instrumented.js` evaluates everything else: plugins, annotating, and
  ASTs (`input: "json"` and `"node"`). It reads instances through
  `InstanceOps` (`instance.js`).
  - `jsInstance` and `astInstance` are two classes. As object literals
    with the same properties they shared a hidden class, so `ops.typeOf`
    couldn't be inlined: plain values with plugins were about 20% slower
    in a process that also evaluated ASTs.
  - `typeOf` is undefined for `json-missing` and `json-invalid` nodes,
    which pass every schema, and `has` is true for a property whose value
    is missing, so the syntax error is the only error for it.
  - An AST's `entries` and `keys` are arrays, not generators (4–21%
    faster), read by index, not `for...of` (hooks up to 14% faster)
    ([Evaluating ASTs](../../benchmarks/kernel-in-src/evaluating-asts.md),
    [Index loops](../../benchmarks/kernel-in-src/index-loops.md)). The
    loops read an AST object's properties from its children.
  - An AST without plugins or annotating stops early, like `fast.js`
    (5–29% faster), and merges loops as `fast.js` does (below) where no
    group reads marks (31–47% faster), except a type-only item schema,
    which was slower on ASTs. Checking sized typed arrays in the loop
    made GeoJSON's ASTs take 0.62 times as long.
- A schema's property operations are merged into one loop over the
  instance's properties, which is what makes real schemas faster than
  evaluating each operation on its own. Each property is matched once
  against the names, patterns, and `except` selectors. Merging is in the
  evaluators, not a pass, because a merged loop isn't an expression. With
  plugins, only matching is merged (see [Plugins](plugins.md)).
- In `fast.js`, a schema with two or more property operations (one is
  looked up by name, which was faster) also puts its `hasProperty`s and
  `typeIs` of `object` in the loop, so an object schema is one call.
  Type-only property schemas are checked in the loop. Rejected: names by
  length compared with `===` (slower than the lookup), and checking
  property schemas that only allow some scalars in the loop, which slowed
  schemas that barely have them, because every loop shares the closures'
  feedback
  ([What the property loop doesn't do](../../benchmarks/kernel-in-src/property-loop-rejected.md)).
- In `instrumented.js`, the matcher sets a bit for each required name the
  instance has (up to 30), and a `required` group, with its own hooks,
  reads them instead of looking each name up again, which on an AST is a
  search ([Object loops](../../benchmarks/kernel-in-src/object-loops.md)).
- **`undefined` in a value has no type, and a property with it is
  there.** It isn't JSON, but TypeScript lets an optional property have
  it. Checking `has` only when a value is `undefined` costs nothing for
  JSON.
  - Rejected: a property with `undefined` being absent, as
    `JSON.stringify` does. Skipping it in three of `fast.js`'s loops made
    validating `package.json` files take 1.02–1.035 times as long, and
    there are about twenty places.
  - Annotating makes an AST, so it throws a `TypeError` that says so.
    Other values that aren't JSON aren't supported.
- **A name an object has more than once is its last property with it**
  (`withLastNames` in `src/kernel/last-names.js`), as `JSON.parse` keeps,
  so evaluating text says what evaluating its value says. Otherwise text
  that validated could have a value nothing checked.
  - It's done before evaluating, to a copy, because the tree is the
    caller's. Browser's parser marks those nodes (`duplicateNames`), so
    an instance without one costs a property read.
  - When annotating, a copy shares its node's `data`, so annotations are
    on the caller's nodes. A plugin sees the copies.
  - Lint evaluates `default` and `examples` the same way.
  - Rejected: finding duplicates here. Scanning took 35–157% as long as
    validating.
  - Rejected: evaluating every property with the name. `maxProperties`
    and `const` have no answer then, and the text still isn't its value.
  - The warning is browser's, from its parser. An output format has no
    place for one.
- `fast.js`'s loops with an `except` read a property's value first.
  Reading it only where used made V8 12.9+ deoptimize the loop again and
  again
  ([Reading a property's value first](../../benchmarks/kernel-in-src/property-values-first.md)).
  An `except` with no names or patterns (a map's values) doesn't test
  names: `draft-04` and `importmap` took 0.77–0.82 times as long.
  `Object.keys` instead of `for...in` was slower
  ([An `except` that selects every name](../../benchmarks/kernel-in-src/every-name.md)).
- Arrays in `fast.js`: `typeIs` of `array`, `itemCount`, and `eachItem`
  are one evaluator, and an item schema that only checks the type, or
  that the item is a sized array of a type, is checked in the loop. A
  call costs about as much as the check, so calls were most of the time
  on arrays of numbers
  ([Item loops](../../benchmarks/kernel-in-src/item-loops.md)), and on
  GeoJSON's arrays of positions
  ([Arrays of typed arrays](../../benchmarks/kernel-in-src/arrays-of-typed-arrays.md)).
  These aren't passes: the expression is the same. With plugins or
  annotating they can't be merged, because each group and item schema
  has its own hook calls.
- `uniqueItems` compares every pair of a short array, and in a longer
  one only items that could be equal (bucketed by scalar, array length,
  or the first object's first property). Arrays of named objects were
  most of the time of SchemaStore's `.uproject` schema, which is about
  twice as fast with plugins
  ([Unique items](../../benchmarks/kernel-in-src/unique-items.md)). An
  unparsed item isn't a duplicate of anything.
- `oneOfValues` (`enum`) looks scalars up in a set: 14–19% faster on
  `tsconfig.json` files with plugins.
- Evaluators depend on the instance representation, whether it's
  annotating, whether there are plugins, and whether one has an
  `annotation` hook, because the optimizations do. Not on which plugins:
  they're often created per call, so a cache keyed by plugin would always
  miss. `validate` without options goes straight to the fast evaluator.
- Evaluation state lives in the evaluator's closure instead of being
  passed through every call. A nested evaluation, such as from a plugin,
  saves and restores it. The fast evaluator only has the dynamic scope,
  and only for a kernel that reads it
  ([The root without a wrapper](../../benchmarks/kernel-in-src/root-without-a-wrapper.md)).

The evaluators also choose how to run an operation where the expression
doesn't change, so it isn't a pass: bit masks for types, no loop for two
or three groups or a one-case `cases`
([One-case conditionals](../../benchmarks/kernel-in-src/one-case-conditionals.md)),
and lookups for the switches. A `propertySwitch` is a `Map` by value,
which compares scalars as JSON does. Property names are looked up in an
object without a prototype, which was faster than a `Map`, so no name is
inherited, not even `__proto__`.

The switches are operations, not `cases` the evaluators recognize, so
every evaluator gets the lookup and lint can read them. No built-in
keyword lowers to one, but a keyword can, so lint's analyses know them.
