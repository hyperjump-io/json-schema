# Lowering for lint

First recorded 2026-10-23.

`lowerForLint` lowers a document without compiling or retrieving
([Lowering for lint](../../specs/kernel/lowering-for-lint.md)). What the
[prototype](README.md) found from the expressions, against lint's tables,
on 1,483 documents (12,783 keyword groups):

| | Same as the table | Different |
| --- | --- | --- |
| Types a keyword applies to (`keywordType`) | 12,054 | 583 |
| Asserts on its own (`const-or-enum-assertions`) | 12,756 | 27 |
| References (`visitReferences`) | 1,016 | 0 |

- Every type that differs is a keyword with no effect in its schema, which
  applies to nothing (mostly unknown keywords that aren't annotations).
  `format` is left out, since the table doesn't have its types.
- The assertions that differ are the same keywords, and 7 `dependencies`
  with only arrays of names, which do assert on their own. The list leaves
  `dependencies` out because it can have schemas.
- Lint parses every keyword by its shape, so references in `definitions`,
  which has no `lower`, are found.
- A port of `contradictory-limits` passed the rule's tests and gave the
  same messages as the rule on every document.
- Lowering took 0.7–1.7 ms for `package.json` and `tsconfig.json`, and
  about 7 µs for a test case's schema.
