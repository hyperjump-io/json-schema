# `siblings`

A keyword that reads siblings' values, like `additionalProperties` reading
`properties`, declares them in `siblings`, a record of names it chooses to
keyword URIs.

- `lower` and `check` (`context.siblings`) get the values by those names
  and have no other way to find a sibling, so the declaration can't drift
  from what the keyword reads. Tools use it too, like
  `mergeable-schemas`.
- Each sibling is parsed by its own keyword's shape. One that's missing,
  didn't fit its shape, or failed its check is `undefined`.
- They're recorded as the keyword group's `sources`.
- What a keyword reads of the evaluation (marks, the dynamic scope) isn't
  a sibling. It's in its expression.
