import { describeAnnotationTestSuite, testSuiteJsonSchema } from "../../../test/test-suite.js";
import { draft04Dialect } from "./index.js";

const jsonSchema = testSuiteJsonSchema({ dialects: [draft04Dialect] });

describeAnnotationTestSuite({
  description: "JSON-Schema-Test-Suite draft-04 annotations",
  version: 4,
  dialect: draft04Dialect,
  jsonSchema: jsonSchema
});
