# Plugins

First recorded 2026-10-21.

`benchmark/claude/plugin-cost.ts` timed plugins, from empty ones to
BASIC's, on the 2020-12 suite and the real-world corpora, as JS values and
ASTs, back to back with the code before each change. See
[Plugins](../components/kernel/plugins.md).

## What was kept

- Combining plugins into one, which removed an array of states for every
  schema and keyword evaluation: about 25%.
- Indexing the specializations by mode instead of building a string key
  on every call: FLAG on an AST about 15% faster.
- Building a subschema's location without slicing, a location class, and
  not escaping array indexes saved about 3–6% each.
- BASIC and DETAILED collect errors in one list (see
  [Output formats](../components/kernel/output-formats.md)). That only
  helped once the list was cut back only when it's longer: setting its
  length after every passing schema and keyword cost as much as the arrays
  had. BASIC's plugin got about 18% faster on values.
- Dropping the keyword location that follows references, and sharing one
  location for every schema and keyword evaluated on the same instance.
  FLAG didn't change. On the real documents, plugins got 9–23% faster.
  The suite drifted too much between runs to say.

With plugins, `annotate` is defined, so keywords like `title` call it
(23% of keyword evaluations on `package.json`). It made no measurable
difference.

## Rejected

- One location object for the whole evaluation, valid only during a hook,
  with pointers built from stacks when read. Hooks that do nothing were
  12–21% faster, but BASIC's plugin wasn't: it reads both locations for
  every failing keyword, and real schemas fail a lot in branches that pass
  (44,349 errors created for the `package.json` corpus, 76 kept). Plugins
  would also have had to copy what they needed during the hook.
- Recording integers in an `Int32Array` instead of calling hooks. Just
  recording was slower than hooks that do nothing, before anything read
  the trace.
- Taking an AST's instance locations from its nodes. Decoding each one
  made reading every location 25–80% slower. Decoding only those with a
  `%` was about even, and building the pointer a segment at a time was
  already cheap.
- Creating only the errors BASIC keeps. Pushing a shared placeholder
  instead saved 0–3%.
- Writing out the check that cuts the error list back instead of calling a
  method: 3–5% on `tsconfig.json` and 0–2% on OpenAPI, which wasn't worth
  repeating it in four places. BASIC's plugin is still 10–19% slower than
  hooks that do nothing on the real documents.
