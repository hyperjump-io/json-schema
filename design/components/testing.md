# Testing

What's tested by the suite and what's a unit test is in
[The suite tests what keywords mean](../principles/tests-follow-the-suite.md).

- The JSON-Schema-Test-Suite's `main` branch runs for every release: v1
  (the suite's `9999`, plus its proposal tests), 2020-12, 2019-09, and
  draft-04 through draft-07, each in its directory's
  `json-schema-test-suite.test.js`.
- One config runs every test case of a release. Each test case's schema
  and `externalSchemas` are in a session registry, so test cases don't
  see each other's schemas, and `http(s):` is removed so nothing is
  retrieved. Each test is checked as a value, as JSON text, with BASIC,
  and annotated. `format-assertion` test cases run with
  `validateFormats`.
- Each test is also evaluated with lint's evaluator
  ([Evaluating for lint](../specs/kernel/evaluating-for-lint.md)). Its
  result has to be unknown or the suite's. The suite's schemas are valid,
  so this doesn't check broken schemas.
- The annotation tests (`annotation-test-suite.test.js`) compare only
  annotation values, in any order, because annotations don't record the
  schema they came from.
- The runners share `describeValidationTestSuite` and
  `describeAnnotationTestSuite` (`test/test-suite.js`). The annotation
  runner gets the dialect, because the suite names keywords and
  annotations are identified by keyword URI.
- Tests for `conditional`, `itemPattern`, and `requireAllExcept` are in
  `src/dialects/v1/extension-tests`.
