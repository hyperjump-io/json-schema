# Types

- The API is declared in hand-written `.d.ts` files next to the JS. Their
  JSDoc explains the details, which editors show.
- A `.d.ts` next to a `.js` file declares that module's API. One without a
  `.js` file declares a concept (`keyword.d.ts`, `output-format.d.ts`).
- A lint rule's `.d.ts` says what it reports in one sentence and links
  to its page, which explains why it matters and its options. The page's
  examples are tested, so it's the one full explanation.
- A value declared in a `.d.ts` is used as a type with `typeof`:
  `/** @type typeof API.compile */`. TypeScript 7 doesn't let JSDoc use a
  value's name as its type.
- A type predicate, or a return type a union of object literals has to
  fit, goes in `@param` and `@returns`, not `@type`. With `@type`,
  TypeScript 7 infers the function's own type and checks it against that,
  so a predicate is lost and the literals combine into a type with
  `?: undefined` properties, which `Json` doesn't allow.
