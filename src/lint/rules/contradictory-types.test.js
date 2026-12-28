import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import contradictoryTypes from "./contradictory-types.js";

const draft07 = "http://json-schema.org/draft-07/schema#";
const draft2020 = "https://json-schema.org/draft/2020-12/schema";

describe("contradictory-types", () => {
  test("type next to $ref", async () => {
    const json = `{ "$schema": "${draft2020}", "type": "string", "$ref": "#/$defs/a", "$defs": { "a": { "type": "number" } } }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql(["'type' allows only strings, but 'type' in '$ref' allows only numbers, so nothing is valid"]);
    expect(file.messages[0].ruleId).to.equal("contradictory-types");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    expect(file.messages[0].column).to.equal(json.indexOf(`"$ref"`) + 1);
  });

  test("schemas in allOf", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "type": ["string", "null"] }, { "type": "object" }] }`))
      .to.eql(["'type' in 'allOf' allows only strings or null, but 'type' in 'allOf' allows only objects, so nothing is valid"]);
  });

  test("draft-07 references", async () => {
    expect(await reasons(`{
      "$schema": "${draft07}",
      "allOf": [{ "$ref": "#/definitions/a" }, { "$ref": "#/definitions/b" }],
      "definitions": { "a": { "type": "array" }, "b": { "type": "boolean" } }
    }`)).to.eql(["'type' in 'allOf' allows only arrays, but 'type' in 'allOf' allows only booleans, so nothing is valid"]);
  });

  test("three types where each two have one in common", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "type": ["string", "number"], "allOf": [{ "type": ["number", "null"] }, { "type": ["string", "null"] }] }`))
      .to.eql(["'type' allows only strings or numbers, 'type' in 'allOf' allows only numbers or null, and 'type' in 'allOf' allows only strings or null, so nothing is valid"]);
  });

  test("types in common", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "type": ["string", "null"], "allOf": [{ "type": "string" }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "number", "allOf": [{ "type": "integer" }] }`)).to.eql([]);
  });

  test("a branch that never matches", async () => {
    const json = `{ "$schema": "${draft2020}", "type": "string", "oneOf": [{ "minLength": 1 }, { "type": "number" }] }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql(["'type' allows only strings, but 'type' in 'oneOf/1' allows only numbers, so 'oneOf/1' never matches"]);
    expect(file.messages[0].column).to.equal(json.indexOf(`{ "type": "number" }`) + 1);

    // Every one is reported
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "type": "number" }, { "type": "null" }], "type": "string" }`)).to.have.length(2);
  });

  test("a branch that's a draft-07 reference", async () => {
    expect(await reasons(`{
      "$schema": "${draft07}",
      "type": "string",
      "oneOf": [{ "$ref": "#/definitions/a" }, { "minLength": 1 }],
      "definitions": { "a": { "type": "object" } }
    }`)).to.eql(["'type' allows only strings, but 'type' in 'oneOf/0' allows only objects, so 'oneOf/0' never matches"]);
  });

  test("a branch in a schema that has to pass", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "string", "allOf": [{ "anyOf": [{ "type": "number" }, {}] }] }`))
      .to.eql(["'type' allows only strings, but 'type' in 'anyOf/0' in 'allOf' allows only numbers, so 'anyOf/0' in 'allOf' never matches"]);
    // Reported in the applied schema only
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "type": "string", "anyOf": [{ "type": "number" }, {}] }] }`))
      .to.eql(["'type' allows only strings, but 'type' in 'anyOf/0' allows only numbers, so 'anyOf/0' never matches"]);
  });

  test("a branch with a contradiction of its own is reported there", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "string", "anyOf": [{ "type": "string", "allOf": [{ "type": "number" }] }, {}] }`))
      .to.eql(["'type' allows only strings, but 'type' in 'allOf' allows only numbers, so nothing is valid"]);
  });

  test("a branch with another type for a property", async () => {
    /** @type (required: string) => Promise<string[]> */
    const withRequired = (required) => reasons(`{ "$schema": "${draft2020}", ${required} "properties": { "id": { "type": "string" } }, "anyOf": [{ "properties": { "id": { "type": "integer" } } }, {}] }`);

    expect(await withRequired(`"required": ["id"],`)).to.eql(["'properties' allows only strings for 'id', but 'properties' in 'anyOf/0' allows only integers, so 'anyOf/0' never matches"]);
    // It matches without the property
    expect(await withRequired("")).to.eql([]);
  });

  test("a branch for each type", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "type": ["string", "null"], "anyOf": [{ "type": "string" }, { "type": "null" }] }`)).to.eql([]);
  });

  test("schemas that don't have to pass", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "string", "not": { "type": "number" }, "if": { "type": "number" } }`)).to.eql([]);
  });

  test("a property with another type in a referenced schema", async () => {
    const json = `{ "$schema": "${draft2020}", "$ref": "#/$defs/a", "properties": { "id": { "type": "integer" } }, "$defs": { "a": { "properties": { "id": { "type": "string" } } } } }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql(["'properties' in '$ref' allows only strings for 'id', but 'properties' allows only integers, so 'id' is never valid"]);
    expect(file.messages[0].column).to.equal(json.indexOf(`"id"`) + 1);

    expect(await reasons(json.replace(`"$ref"`, `"required": ["id"], "$ref"`))).to.eql(["'properties' in '$ref' allows only strings for 'id', but 'properties' allows only integers, so no object is valid"]);
  });

  test("a property that patternProperties or additionalProperties applies to", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "id": { "type": "integer" } }, "patternProperties": { "^i": { "type": "string" } } }`))
      .to.eql(["'properties' allows only integers for 'id', but 'patternProperties' allows only strings, so 'id' is never valid"]);
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "id": { "type": "integer" } }, "allOf": [{ "additionalProperties": { "type": "string" } }] }`))
      .to.eql(["'properties' allows only integers for 'id', but 'additionalProperties' in 'allOf' allows only strings, so 'id' is never valid"]);
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "id": { "type": "integer" } }, "additionalProperties": { "type": "string" } }`)).to.eql([]);
  });

  test("a property's type behind a reference", async () => {
    expect(await reasons(`{
      "$schema": "${draft07}",
      "allOf": [{ "$ref": "#/definitions/a" }, { "properties": { "id": { "$ref": "#/definitions/id" } } }],
      "definitions": { "a": { "properties": { "id": { "type": "string" } } }, "id": { "type": "integer" } }
    }`)).to.eql(["'properties' in 'allOf' allows only strings for 'id', but 'properties' in 'allOf' allows only integers, so 'id' is never valid"]);
  });

  test("a property's types that overlap or that don't have to pass", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "id": { "type": "integer" } }, "allOf": [{ "properties": { "id": { "type": "number" } } }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "id": { "type": "integer" } }, "allOf": [{ "properties": { "id": { "minLength": 1 } } }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "id": { "type": "integer" } }, "anyOf": [{ "properties": { "id": { "type": "string" } } }, {}] }`)).to.eql([]);
  });

  test("a property's types in the same schema are reported there", async () => {
    // In the property's own schema
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "id": { "type": "integer", "allOf": [{ "type": "string" }] } } }`))
      .to.eql(["'type' allows only integers, but 'type' in 'allOf' allows only strings, so nothing is valid"]);
    // In the applied schema that has both
    expect(await reasons(`{ "$schema": "${draft2020}", "$ref": "#/$defs/a", "$defs": { "a": { "properties": { "id": { "type": "integer" } }, "patternProperties": { "^i": { "type": "string" } } } } }`)).to.have.length(1);
  });

  test("types of different values", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "object", "properties": { "a": { "type": "string" } } }`)).to.eql([]);
  });

  test("types in the same applied schema are reported there", async () => {
    const json = `{ "$schema": "${draft2020}", "$ref": "#/$defs/a", "$defs": { "a": { "type": "string", "allOf": [{ "type": "number" }] } } }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.column)).to.eql([json.indexOf(`"allOf"`) + 1]);
  });

  test("a recursive reference", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "string", "allOf": [{ "$ref": "#" }] }`)).to.eql([]);
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(contradictoryTypes)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
