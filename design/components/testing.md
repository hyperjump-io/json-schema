# Testing

What's tested by the suite and what's a unit test is in
[The suite tests what keywords mean](../principles/tests-follow-the-suite.md).

- The JSON-Schema-Test-Suite's `main` branch runs for every release.
- One config runs every test case of a release. Each test case's schemas
  are in a session registry, so test cases don't see each other's schemas.
- Each test is also evaluated with lint's evaluator
  ([Evaluating for lint](../specs/kernel/evaluating-for-lint.md)). Its
  result has to be unknown or the suite's. The suite's schemas are valid,
  so this doesn't check broken schemas.
- The annotation tests compare only annotation values, in any order,
  because annotations don't record the schema they came from. The runner
  gets the dialect, because the suite names keywords and annotations are
  identified by keyword URI.
