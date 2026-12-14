# `siblings`

A keyword that reads siblings' values, like `additionalProperties` reading
`properties`, declares them in `siblings`, a record of names it chooses to
keyword URIs.

- `lower` and `check` can read only declared siblings, so the declaration
  can't drift from what the keyword reads.
- Each sibling is parsed by its own keyword's shape.
- What a keyword reads of the evaluation (marks, the dynamic scope) isn't
  a sibling. It's in its expression.
