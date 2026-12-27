import { v1Dialect, jsonSchemaConfig, lint } from "@hyperjump/json-schema";

const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect] });

export const results = await lint(jsonSchema, "https://example.com/schema");
