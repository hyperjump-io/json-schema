import { v1Dialect, draft04Dialect, draft06Dialect, draft07Dialect, draft201909Dialect, draft202012Dialect, jsonSchemaConfig, validator } from "@hyperjump/json-schema";

const jsonSchema = jsonSchemaConfig({
  dialects: [v1Dialect, draft04Dialect, draft06Dialect, draft07Dialect, draft201909Dialect, draft202012Dialect]
});

const isValid = await validator(jsonSchema, "https://example.com/schema");
export const result = isValid(42);
