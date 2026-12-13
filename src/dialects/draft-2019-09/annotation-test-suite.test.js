import { describeAnnotationTestSuite, testSuiteJsonSchema } from "../../../test/test-suite.js";
import { draft201909Dialect } from "./index.js";

const jsonSchema = testSuiteJsonSchema({ dialects: [draft201909Dialect] });

describeAnnotationTestSuite({
  description: "JSON-Schema-Test-Suite 2019-09 annotations",
  version: 2019,
  dialect: draft201909Dialect,
  jsonSchema: jsonSchema
});
