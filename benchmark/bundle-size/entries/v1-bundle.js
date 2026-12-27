import { v1Dialect, jsonSchemaConfig, bundle } from "@hyperjump/json-schema";

const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect] });

export const bundled = await bundle(jsonSchema, "https://example.com/schema");
