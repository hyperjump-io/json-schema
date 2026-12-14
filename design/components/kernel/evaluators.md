# Evaluators

- `fast.js` is for plain values without plugins or annotations, so it
  doesn't go through `InstanceOps`. Sharing one implementation made call
  sites polymorphic: plain-value closures were 1.16 times as fast on
  `package.json`, 1.23 on OpenAPI 3.0, and about the same on
  `tsconfig.json` (FLAG).
- `instrumented.js` evaluates everything else: plugins, annotating, and
  ASTs.
  - Rejected: a second copy of `instrumented.js` for ASTs
    (`./instrumented.js?ast`) instead of an `InstanceOps` class each. It
    did about as well, but needs a module specifier with a query, which
    not every tool supports.
  - `has` is true for a property whose value couldn't be parsed, so the
    syntax error is the only error for it.
  - An AST's `entries` and `keys` are arrays, not generators (4–21%
    faster), read by index, not `for...of` (hooks up to 14% faster).
    `InstanceOps` still says they return an `Iterable`, so a keyword
    doesn't depend on it.
  - A plain object's properties are read with `for...in`, value first,
    not `ops.entries`, which makes an array for each object. Calling a
    function for each property, so one body serves both representations,
    made ASTs up to 16% slower, so the bodies are written out for each.
    Rejected: a generator for `jsInstance.entries`, 10–18% faster than
    `Object.entries` alone but 35–45% slower on `package.json`.
  - A schema of one group that doesn't read marks or the dynamic scope
    has no loop over groups and no set for its marks: with hooks,
    0.83–1.00 times as long.
  - An AST without plugins or annotating stops early, like `fast.js`,
    and merges loops as `fast.js` does where no group reads marks, except
    a type-only item schema, which was slower on ASTs (GeoJSON 4–5%,
    because V8 had already inlined the call). Checking sized typed
    arrays in the loop made GeoJSON's ASTs take 0.62 times as long.
  - Rejected: converting an AST without error nodes to its value and
    evaluating that with `fast.js`. Converting cost about as much as
    evaluating on `package.json`.
  - Rejected: an index of each AST object's names for `has` and `get`
    (1.01–1.09 times as long). Lookups are rare next to `entries`.
  - The matcher that finds each group's properties reads `entries`.
    Reading an AST object's children there was mixed (0.97–1.04).
  - The matcher sets a bit for each required name the instance has, and
    a `required` group reads them instead of looking each name up again,
    which on an AST is a search.
- Merging a schema's property operations into one loop is in the
  evaluators, not a pass, because a merged loop isn't an expression.
- In `fast.js`, a schema with two or more property operations also puts
  its `hasProperty`s and `typeIs` of `object` in the loop, so an object
  schema is one call. Type-only property schemas are checked in the loop.
  Helm's `Chart.lock` schema took 0.43 times as long (FLAG). One property
  operation is looked up by name: a loop over every property was
  1.10–1.20 times as long.
  - Rejected: names bucketed by length and compared with `===`, which
    took 1.05–1.14 times as long as the lookup, and `jshintrc` (70
    names) twice as long.
  - Rejected: checking property schemas that only allow some scalars in
    the loop, as a set. It slowed schemas that barely have them
    (`omnisharp` 1.054–1.096), because every loop shares the closures'
    feedback. A copy of the two loops for loops with sets kept the gains
    without the losses, but would write each loop twice, the same but
    for one test, only for V8's feedback.
  - Rejected: comparing a scalar `const` or `enum` in the `property`
    evaluator instead of calling the value's evaluator: 0.995 by
    geometric mean, because V8 already inlines the call.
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
  (`src/kernel/last-names.js`). Otherwise text that validated could have
  a value nothing checked.
  - A plugin sees the copies. Lint evaluates `default` and `examples`
    the same way.
  - Rejected: finding duplicates here. Scanning took 35–157% as long as
    validating.
  - Rejected: evaluating every property with the name. `maxProperties`
    and `const` have no answer then, and the text still isn't its value.
  - The warning is browser's, from its parser. An output format has no
    place for one.
- An `except` with no names or patterns (a map's values) doesn't test
  names in `fast.js`: `draft-04` and `importmap` took 0.77–0.82 times as
  long.
  - Rejected: `Object.keys` instead of `for...in`. It makes an array for
    each object: every loop in `fast.js` written that way took 1.28
    times as long by geometric mean on `jsonschema-benchmark`'s 37
    schemas.
- Arrays in `fast.js`: `typeIs` of `array`, `itemCount`, and `eachItem`
  are one evaluator, and an item schema that only checks the type, or
  that the item is a sized array of a type, is checked in the loop. A
  call costs about as much as the check, so calls were most of the time
  on arrays of numbers (GeoJSON took 0.53 times as long) and of
  positions. These aren't passes: the expression is the same. With
  plugins or annotating they can't be merged, because each group and
  item schema has its own hook calls.
  - `number` and `string` are checked with `typeof` and a literal, which
    took 0.83–0.92 times as long as the type mask.
  - An `eachItem` whose item schema isn't only a type check has its own
    loop. Through the loop of the merged evaluator, it was a second call
    for each array (1.01–1.02 times as long).
  - Rejected: a `typeof` for each of two types instead of the mask.
    Slower on `semantic-release` (0.097 to 0.11 ms).
- `uniqueItems` compares every pair of a short array, and from 8 items
  only items that could be equal (bucketed by scalar, array length, or
  the first object's first property). 8 was a little faster than 16 or
  32. SchemaStore's `.uproject` schema took 0.19 times as long (FLAG).
  Rejected: canonical JSON text for each item, with its names sorted,
  which cost more than the comparisons it saved (3.3 to 3.55 ms).
- `oneOfValues` (`enum`) looks scalars up in a set: 14–19% faster on
  `tsconfig.json` files with plugins.
- Evaluation state lives in the closures instead of being
  passed through every call. A nested evaluation, such as from a plugin,
  saves and restores it. The fast evaluator only has the dynamic scope,
  and only for a kernel that reads it. Otherwise its root evaluator has
  no wrapper to save and restore it, which was about a fifth of the time
  on `yamllint`, whose kernel is one `property`.

The evaluators also choose how to run an operation where the expression
doesn't change, so it isn't a pass: bit masks for types (FLAG on
`package.json` 1.03–1.07 times as fast), no loop for two or three groups
(1.07–1.16 times as fast on the corpora) or a one-case `cases`
(`draft-04`, whose `dependencies` lower to them, took 0.83 times as
long), and lookups for the switches. Looking a `propertySwitch` case up
in a `Map` took 0.48–1.00 times as long in `fast.js`, and keyed by a
string of the type and value 0.93–1.08.

The switches are operations, not `cases` the evaluators recognize, so
every evaluator gets the lookup and lint can read them. Against
`fast.js` recognizing them, FLAG took 0.84–1.00 times as long, and
hooks 0.62–0.99, because dispatching by type applies with plugins too. No
built-in keyword lowers to one, but a keyword can, so lint's analyses
know them.

## Open questions and limitations

- **GeoJSON** still has a call for each ring and polygon through the
  merged array evaluator, and the property loop and tag dispatch on each
  object.
- **`cypress` got slower reading values first** in `fast.js`'s property
  loops (0.080 to 0.112 ms). 7 of
  its 981 instances have names the schema doesn't, which miss V8's
  enum-cache fast path for `instance[name]`, and so every name is read
  generically. Why they miss isn't known. Reading only the names the
  loop knows kept `cypress` fast, but brought back what reading values
  first fixes.
- **Plain values with plugins in a process that also evaluates ASTs**
  are about 10% slower on small `tsconfig.json` files, from the closures
  seeing two kinds of instance. Only duplicating the code would avoid
  it.
