# Reading a property's value first

First recorded 2026-10-28.

On Node 23.7.0 (V8 12.9), which `jsonschema-benchmark` runs, nest-cli
took about 2.7 times what it takes on Node 22, and eight other schemas
1.5–2.7 times. `--trace-deopt` showed `fast.js`'s property loop
deoptimized 663–806 times on nest-cli ("Insufficient type feedback for
generic keyed access") at `instance[name]` and `entries[name]`. Node 26 is
the same as 23.

Reading `instance[name]` once, as the first statement of the `for … in`,
fixes it (5 deopts). On Node 23, nest-cli went from 0.70 to 0.26 ms, the
same as Node 22, and the 36 schemas from 0.497 to 0.411 ms by geometric
mean (Node 22: 0.402 to 0.406). In `jsonschema-benchmark`, 0.34 to
0.28 ms.

- Known limitation: cypress got slower, 0.080 to 0.112 ms. 7 of its 981
  instances have names the schema doesn't, and miss V8's enum-cache fast
  path for `instance[name]`. Now that every value is read, they make the
  read megamorphic, so every name is read generically. Why they miss isn't
  known.
- Rejected: reading the value only for names the loop knows. It keeps
  cypress at 0.08 ms but brings the deopts back (615–786). Looking
  `entries[name]` up through a function, or a `Map`, didn't fix them
  either.
- Rejected: `Object.keys` in place of `for … in`. It fixed them, but was
  1.1–1.45 times as slow on most other schemas, on Node 22 and 23, because
  it makes an array for each object.
