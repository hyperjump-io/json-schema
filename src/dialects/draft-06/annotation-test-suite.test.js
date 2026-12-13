import { describeAnnotationTestSuite, testSuiteJsonSchema } from "../../../test/test-suite.js";
import { draft06Dialect } from "./index.js";

const jsonSchema = testSuiteJsonSchema({ dialects: [draft06Dialect] });

describeAnnotationTestSuite({
  description: "JSON-Schema-Test-Suite draft-06 annotations",
  version: 6,
  dialect: draft06Dialect,
  jsonSchema: jsonSchema
});
