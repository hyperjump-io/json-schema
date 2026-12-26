import { describe, test, expect } from "vitest";
import { jsonSchemaConfig, SchemaError } from "../json-schema.js";
import { toVFileMessage } from "../output/validation-error.js";
import { SchemaRegistry } from "../registry/schema-registry.js";
import { v1Dialect, v1DialectUri } from "../dialects/v1/index.js";
import { compile } from "../operations/compile.js";

describe("SchemaError", () => {
  test("its message describes the first problem", async () => {
    const error = await schemaError(`{ "$schema": "${v1DialectUri}", "$id": "https://example.com/bad", "minLength": -1 }`);

    expect(error.message).to.equal("The schema at 'https://example.com/bad' is invalid: Expected a non-negative integer");
  });

  test("its message counts the other problems", async () => {
    const error = await schemaError(`{ "$schema": "${v1DialectUri}", "$id": "https://example.com/bad", "minLength": -1, "maxLength": -1 }`);

    expect(error.messages).to.have.length(2);
    expect(error.message).to.equal("The schema at 'https://example.com/bad' is invalid: Expected a non-negative integer (and 1 more problem)");
  });

  test("a problem converts to a VFileMessage", async () => {
    const error = await schemaError(`{
  "$schema": "${v1DialectUri}",
  "$id": "https://example.com/bad",
  "minLength": -1
}`);
    const message = toVFileMessage(error.messages[0]);

    expect(String(message)).to.equal("4:16-4:18: Expected a non-negative integer");
    expect(message).to.include({
      ruleId: "https://json-schema.org/keyword/minLength",
      source: "json-schema",
      file: "https://example.com/bad",
      fatal: true
    });
  });

  test.each([
    ["an unknown keyword", { minLenght: 1 }, "unknown-keyword", "bad#/$defs/a/minLenght"],
    ["an unknown keyword in an embedded schema", { $id: "embedded", minLenght: 1 }, "unknown-keyword", "embedded#/minLenght"],
    ["a value that isn't a schema", 1, "invalid-schema", "bad#/$defs/a"],
    ["a value of the wrong type", { properties: 1 }, "https://json-schema.org/keyword/properties", "bad#/$defs/a/properties"],
    ["a dialect that isn't a string", { $id: "embedded", $schema: 1 }, "invalid-dialect", "bad#/$defs/a/$schema"],
    ["an invalid identifier", { $id: "%%" }, "https://json-schema.org/keyword/id", "bad#/$defs/a/$id"],
    ["an invalid reference", { $ref: "%%" }, "https://json-schema.org/keyword/ref", "bad#/$defs/a/$ref"],
    ["a duplicate anchor", { $defs: { b: { $anchor: "x" }, c: { $anchor: "x" } } }, "duplicate-anchor", "bad#/$defs/a/$defs/c/$anchor"],
    ["a value that fails its keyword's check", { minLength: -1 }, "https://json-schema.org/keyword/minLength", "bad#/$defs/a/minLength"]
  ])("a problem without a position says where it is: %s", async (_description, schema, ruleId, location) => {
    const error = await schemaError({ $schema: v1DialectUri, $id: "https://example.com/bad", $defs: { a: schema } });

    expect(error.messages.map(({ ruleId, valueLocation, place }) => ({ ruleId, valueLocation, place }))).to.eql([
      { ruleId, valueLocation: `https://example.com/${location}`, place: undefined }
    ]);
  });
});

/** @type (schema: any) => Promise<SchemaError> */
const schemaError = async (schema) => {
  const jsonSchema = jsonSchemaConfig({
    dialects: [v1Dialect],
    registry: new SchemaRegistry().with(schema)
  });

  try {
    await compile(jsonSchema, "https://example.com/bad");
  } catch (error) {
    if (error instanceof SchemaError) {
      return error;
    }
    throw error;
  }
  throw Error("Expected a SchemaError");
};
