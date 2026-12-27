import { v1Dialect, BASIC, jsonSchemaConfig, validator } from "@hyperjump/json-schema";

const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect] });

const check = await validator(jsonSchema, "https://example.com/schema", { output: BASIC });
export const result = check(42);
