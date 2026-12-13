import { describeAnnotationTestSuite, testSuiteJsonSchema } from "../../../test/test-suite.js";
import { draft07Dialect } from "./index.js";

const jsonSchema = testSuiteJsonSchema({ dialects: [draft07Dialect] });

describeAnnotationTestSuite({
  description: "JSON-Schema-Test-Suite draft-07 annotations",
  version: 7,
  dialect: draft07Dialect,
  jsonSchema: jsonSchema
});
