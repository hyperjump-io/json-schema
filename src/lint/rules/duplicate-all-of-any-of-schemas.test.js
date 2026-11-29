import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import duplicateAllOfAnyOfSchemas from "./duplicate-all-of-any-of-schemas.js";

const draft2020 = "https://json-schema.org/draft/2020-12/schema";

describe("duplicate-all-of-any-of-schemas", () => {
  test("a duplicate in allOf", async () => {
    const json = `{ "$schema": "${draft2020}", "allOf": [{ "type": "string" }, { "type": "string" }] }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql(["This schema is already in 'allOf', so it has no effect"]);
    expect(file.messages[0].ruleId).to.equal("duplicate-all-of-any-of-schemas");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    const offset = json.lastIndexOf(`{ "type": "string" }`);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: offset + 1, offset },
      end: { line: 1, column: offset + 21, offset: offset + 20 }
    });
  });

  test("a duplicate in anyOf", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "type": "integer" }, { "type": "integer" }, { "type": "string" }] }`)).to.eql([
      "This schema is already in 'anyOf', so it has no effect"
    ]);
  });

  test("schemas are compared by what they mean", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "minimum": 1, "type": "integer" }, { "type": "integer", "minimum": 1.0 }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [true, {}] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "const": 1 }, { "enum": [1] }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "$comment": "a" }, { "$comment": "b" }] }`)).to.have.length(1);
  });

  test("subschemas are compared by what they mean", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "items": { "type": "string" } }, { "items": { "type": ["string"] } }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "items": { "type": "string" } }, { "items": { "type": "number" } }] }`)).to.eql([]);
  });

  test("references to the same schema, written differently", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "$id": "https://example.com/a",
      "anyOf": [{ "$ref": "#/$defs/b" }, { "$ref": "https://example.com/a#/$defs/b" }],
      "$defs": { "b": { "type": "string" } }
    }`)).to.have.length(1);
  });

  test("schemas that refer to themselves", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "anyOf": [{ "$ref": "#/$defs/b" }, { "$ref": "#/$defs/c" }],
      "$defs": {
        "b": { "items": { "$ref": "#/$defs/b" } },
        "c": { "items": { "$ref": "#/$defs/c" } }
      }
    }`)).to.have.length(1);
  });

  test("schemas that refer to themselves in different ways", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "anyOf": [{ "$ref": "#/$defs/b" }, { "$ref": "#/$defs/c" }],
      "$defs": {
        "b": { "items": { "$ref": "#/$defs/b" } },
        "c": { "items": { "$ref": "#/$defs/d" } },
        "d": { "items": { "$ref": "#/$defs/e" } },
        "e": { "items": { "$ref": "#/$defs/c" } }
      }
    }`)).to.have.length(1);
  });

  test("a duplicate among many schemas", async () => {
    const schemas = Array.from({ length: 50 }, (_, index) => ({ type: "object", properties: { kind: { const: index } }, required: ["kind"] }));
    const anyOf = [...schemas, { required: ["kind"], properties: { kind: { enum: [7] } }, type: "object" }, { type: "object" }];
    expect(await reasons(JSON.stringify({ $schema: draft2020, anyOf }))).to.have.length(1);
  });

  test("annotations from different keywords aren't the same", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "title": "a" }, { "description": "a" }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "title": "a" }, { "title": "b" }] }`)).to.eql([]);
  });

  test("oneOf isn't reported", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [true, true] }`)).to.eql([]);
  });

  test("in a subschema", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "items": { "anyOf": [false, false] } }`)).to.have.length(1);
  });

  test("properties named like the keywords", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "allOf": { "enum": [[true, true]] }, "anyOf": { "const": [1, 1] } } }`)).to.eql([]);
  });

  test("draft-04", async () => {
    expect(await reasons(`{ "$schema": "http://json-schema.org/draft-04/schema#", "allOf": [{}, {}] }`)).to.have.length(1);
  });

  // Each applies the list through a resource with its own dynamic anchor,
  // so they're a list of strings and a list of numbers
  test("schemas that apply the same schema with different dynamic scopes", async () => {
    const defs = `{"list": {"$id": "https://example.com/list", "type": "array", "items": {"$dynamicRef": "#T"}, "$defs": {"T": {"$dynamicAnchor": "T"}}}, "strings": {"$id": "https://example.com/strings", "$ref": "list#", "$defs": {"T": {"$dynamicAnchor": "T", "type": "string"}}}, "numbers": {"$id": "https://example.com/numbers", "$ref": "list#", "$defs": {"T": {"$dynamicAnchor": "T", "type": "number"}}}}`;
    expect(await reasons(`{ "$schema": "${draft2020}", "$id": "https://example.com/root", "anyOf": [{ "$ref": "strings#" }, { "$ref": "numbers#" }], "$defs": ${defs} }`)).to.eql([]);
  });

  test("schemas in one resource that has a dynamic anchor", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "$dynamicAnchor": "T", "anyOf": [{ "$ref": "#/$defs/a" }, { "$ref": "#/$defs/b" }], "$defs": { "a": { "items": { "$dynamicRef": "#T" } }, "b": { "items": { "$dynamicRef": "#T" } } } }`)).to.have.length(1);
  });

  // The keyword's value is an error, so what the schema allows isn't known
  test("a schema with a keyword whose value isn't valid", async () => {
    expect(await reasons(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "allOf": [{ "type": "string" }, { "type": "string", "pattern": "[" }] }`)).to.eql(["Expected a regular expression"]);
    expect(await reasons(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{ "pattern": "[" }, { "pattern": "(" }] }`)).to.eql(["Expected a regular expression", "Expected a regular expression"]);
  });

  // Leaving out the one with the anchor would break the reference
  test("the earlier schema is the duplicate if something could refer to the later one", async () => {
    const json = `{ "$schema": "https://json-schema.org/draft/2020-12/schema", "properties": { "a": { "$ref": "#name" } }, "allOf": [{ "type": "object" }, { "$anchor": "name", "type": "object" }] }`;
    const file = await lint(json);
    expect(file.messages).to.have.length(1);
    const offset = json.indexOf(`{ "type": "object" }`);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: offset + 1, offset },
      end: { line: 1, column: offset + 21, offset: offset + 20 }
    });
  });

  test("a schema with a resource, a definition something refers to, or a dynamic anchor isn't left out", async () => {
    expect(await reasons(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{ "$id": "https://example.com/a", "type": "string" }, { "$id": "https://example.com/b", "type": "string" }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "$ref": "#/anyOf/1/$defs/x", "anyOf": [{ "type": "string" }, { "type": "string", "$defs": { "x": { "type": "number" } } }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{ "$dynamicAnchor": "T", "type": "string" }, { "$dynamicAnchor": "U", "type": "string" }] }`)).to.eql([]);
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(duplicateAllOfAnyOfSchemas)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
