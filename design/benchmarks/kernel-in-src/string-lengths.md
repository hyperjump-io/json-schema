# String lengths without counting

First recorded 2026-10-28.

On vercel (64 `maxLength`s) and aws-cdk, counting a string's code points
was 30–50% of FLAG. A string of n code units has from ⌈n/2⌉ to n code
points, so `codePointLengthIsWithin` fails one with fewer than `min` code
units or more than twice `max`, passes one with at most `max` and at least
twice `min`, and only counts the rest. `fast.js`, `instrumented.js`, and
the lint evaluator use it.

Node 23.7.0, ms for a run once the corpus has run 400 times: vercel 0.65
to 0.29, aws-cdk 0.057 to 0.028, pulumi 0.86 to 0.60, cypress 0.100 to
0.070. The geometric mean of all 36 schemas was 0.94, and results are the
same.

Rejected: looking a property's entry up by its name's length, then with
`===` among names of that length, as corvus-ts's generated `switch` does.
jshintrc (70 names) was twice as slow, and draft-04, OpenAPI, and cspell
about 1.1 times. Faster only on helm-chart-lock (0.74) and aws-cdk.
