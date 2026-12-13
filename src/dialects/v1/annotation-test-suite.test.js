import { describeAnnotationTestSuite, testSuiteJsonSchema } from "../../../test/test-suite.js";
import { v1Dialect } from "./index.js";

const jsonSchema = testSuiteJsonSchema({ dialects: [v1Dialect] });

describeAnnotationTestSuite({
  description: "JSON-Schema-Test-Suite v1 annotations",
  // v1 is in the spec but not released, so the suite calls it 9999
  version: 9999,
  dialect: v1Dialect,
  jsonSchema: jsonSchema
});
