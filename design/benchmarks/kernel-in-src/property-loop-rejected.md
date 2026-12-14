# What the property loop doesn't do

First recorded 2026-11-10.

corvus-ts was about 3.7 times as fast as v2 on `ui5`. Its generated object
loops switch on a name's length, compare names with `===`, and check a
value that has to be one of some scalars inline. Two of those were tried
in `fast.js`'s property loop. Neither is done. `ab.ts` FLAG, B/A against
HEAD, Node 22.22.

## Names by length

Names bucketed by length and compared with `===`, instead of looked up in
the object of entries, was slower: 1.05–1.14 (`vercel` 1.136). V8's lookup
of an interned name in an object is faster than a search written in a
closure.

## Values in the loop

A property schema that only allows some scalars, as a set on the entry
checked in the loop with `has`: `clang-format` 0.804, `dependabot` 0.809,
`ui5` 0.969, but `omnisharp` 1.054–1.096 and `stale`, `nest-cli`, and
`cypress` 1.02–1.05. Every property loop is built from the same closures,
so they share V8's feedback: once any loop in the process has a set, every
loop loads and tests it.

A copy of the two loops for loops with sets removed the losses and kept
the gains. It isn't done: the two loops would each be written twice, the
same but for one test, and kept that way only for V8's feedback.
