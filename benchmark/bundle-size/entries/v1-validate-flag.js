import { v1Dialect, jsonSchemaConfig, validator } from "@hyperjump/json-schema";

const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect] });

const isValid = await validator(jsonSchema, "https://example.com/schema");
export const result = isValid(42);
