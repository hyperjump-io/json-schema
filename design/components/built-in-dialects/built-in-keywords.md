# Built-in keywords

- The v1 dialect (`src/dialects/v1`) includes the `propertyDependencies`
  proposal, and `conditional`, `itemPattern`, and `requireAllExcept` under
  a comment, because they aren't full proposals yet.
- `itemPattern`'s check rejects `"*"`, `"+"`, or `"?"` with nothing before
  it to repeat (at the start of a pattern or group, or after `"|"`).
  Without it, lowering threw a `TypeError` with no place in the schema.
  An operator after another repeats the repeat, and nothing forbids it.
- Equality (`const`, `enum`, `uniqueItems`) compares through
  `InstanceOps`, without copying the AST. An unparsable value is equal for
  `const` and `enum` and different for `uniqueItems`, so it never causes
  an error of its own.
- Keywords that depend on a sibling (`additionalProperties`, `items`,
  `contains`, `if`) read it from the schema AST when compiled. `then`,
  `else`, `minContains`, and `maxContains` have no effect on their own.
- Compiled maps of schemas are `[name, handle]` pairs, because
  `__proto__` can't be a plain object's property.
- The meta-data and content keywords are annotations. Content keywords
  only annotate strings, `contentSchema` only with a `contentMediaType`,
  and content isn't decoded or validated.

## `multipleOf`

- `multipleOf` is exact for numbers as the decimals they're written as
  (`src/kernel/multiple-of.js`). Both are scaled by a power of ten to
  integers, exact below 2^50, with the scale found at compile time: 5–15ns
  a value, about what a tolerance took. Larger numbers compare their
  shortest decimals as `BigInt`s (about 0.5µs). Past about 17 significant
  digits, a number has lost them when parsed.
- Rejected: a fixed tolerance of 1.19e-7. With a divisor like 1e-8,
  every number was a multiple. Scaled by the divisor, the remainder's
  error still grows with the value, so a large integer wasn't a multiple
  of 1e-8.
- Rejected: a tolerance relative to the quotient. None suits every size:
  `1e16` was a multiple of `3.3`, and an overflowing quotient
  (`1e300 / 1e-10`) wasn't a multiple.
- Rejected: always `BigInt`. It's exact but about 0.3µs, through strings,
  and scaled floats are exact for almost every number a schema has.

## Patterns and the `u` flag

- v1's `pattern` and `patternProperties` need a pattern valid with the `u`
  flag, as v1 says. Before v1, a pattern only valid without the flag is
  used without it. 2020-12 allows some flexibility, and real schemas
  escape punctuation, like `\&` and `\%`, valid only without the flag.
  `jsonschema-benchmark`'s `krakend` schema (draft-07) has
  `^\/[^\*\?\&\%]*(\/\*)?$`, which blaze, boon, Go's `jsonschema`,
  corvus-ts, ata-validator, and jsu-js accept and v2 failed. Without the
  flag, `.` and character classes match code units.
- The difference is only in the checks: the drafts' `pattern`,
  `patternProperties`, and `additionalProperties` are in
  `src/keywords/draft-2020-12/`. Everything compiles patterns with
  `patternRegExp` (`src/keywords/utilities.js`), which drops the flag only
  for a pattern that needs that.
- The `regex` format needs the `u` flag in every dialect, because a
  pattern that needs the fallback isn't an ECMA-262 pattern in Unicode
  mode.
- Rejected: the `u` flag only, everywhere. It rejected draft-07 schemas
  other implementations accept, whose authors meant plain patterns.
- Rejected: the fallback everywhere. v1 requires the flag.
- Rejected: one keyword whose check asks the dialect, through a dialect
  option or `CheckContext`: a new public option for one keyword, where
  other differences between dialects are keywords of their own.
- Rejected: never the `u` flag. `\p{…}` and `.` outside the Basic
  Multilingual Plane need it, and JSON Schema's patterns are meant to be
  Unicode-aware.

## `$dynamicRef` in v1

- In v1, `$dynamicRef` names a dynamic anchor, not a URI, and uses the
  outermost schema in the dynamic scope with it, with no lexical fallback.
  With none in scope, evaluation throws, because that's a problem with
  the schema, not the instance.
