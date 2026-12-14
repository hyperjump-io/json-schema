# Building the flag evaluator first

First recorded 2026-11-10, on Node.js 22.22.1, when `validator` and
`validatorFor` started building the FLAG evaluator for a value when they
make their function, instead of on its first call (see
[The kernel](../components/kernel/README.md)).

In the `jsonschema-benchmark` harness, the first call was a median of 76%
(15–95%) of the cold pass, because it optimized the kernel and built the
evaluator. Moving that work, over 36 schemas (geometric means, ms, median
of 3 runs):

| | Before | Now |
| --- | --- | --- |
| Compile | 15.30 | 21.56 |
| Cold | 8.69 | 2.36 |
| Compile and cold | 24.48 | 24.88 |
| Warm | 0.30 | 0.30 |

The work moved without changing the total. The implementations it's
compared with generate their code when they compile, so their cold times
never included it.
