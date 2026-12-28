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

  test("schemas that don't have to pass", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "string", "anyOf": [{ "type": "number" }, {}], "not": { "type": "number" }, "if": { "type": "number" } }`)).to.eql([]);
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
