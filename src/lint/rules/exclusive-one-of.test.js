import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import exclusiveOneOf from "./exclusive-one-of.js";

const draft2020 = "https://json-schema.org/draft/2020-12/schema";

const message = "No value matches more than one schema in 'oneOf', so 'anyOf' means the same";

describe("exclusive-one-of", () => {
  test("schemas with different types", async () => {
    const json = `{ "$schema": "${draft2020}", "oneOf": [{ "type": "string" }, { "type": "number" }] }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql([message]);
    expect(file.messages[0].ruleId).to.equal("exclusive-one-of");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    const keyword = `"oneOf": [{ "type": "string" }, { "type": "number" }]`;
    const offset = json.indexOf(keyword);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: offset + 1, offset },
      end: { line: 1, column: offset + keyword.length + 1, offset: offset + keyword.length }
    });
  });

  test("values, limits, and not", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "const": "a" }, { "enum": ["b", "c"] }, { "type": "number" }] }`)).to.eql([message]);
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "type": "number", "maximum": 3 }, { "type": "number", "minimum": 5 }] }`)).to.eql([message]);
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "type": "string" }, { "not": { "type": "string" } }] }`)).to.eql([message]);
  });

  test("a required property the other schema doesn't allow", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "oneOf": [
        { "type": "object", "required": ["a"] },
        { "type": "object", "properties": { "b": true }, "additionalProperties": false }
      ]
    }`)).to.eql([message]);
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "oneOf": [
        { "type": "object", "required": ["b"] },
        { "type": "object", "properties": { "b": true }, "additionalProperties": false }
      ]
    }`)).to.eql([]);
  });

  test("values a pattern doesn't match", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "enum": ["a", "b"] }, { "pattern": "^c" }] }`)).to.eql([message]);
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "enum": ["a", "cb"] }, { "pattern": "^c" }] }`)).to.eql([]);
  });

  test("integers with limits that only overlap between two integers", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "type": "integer", "maximum": 2.5 }, { "type": "integer", "minimum": 2.2 }] }`)).to.eql([message]);
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "type": "integer", "maximum": 3.5 }, { "type": "integer", "minimum": 2.2 }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "type": "number", "maximum": 2.5 }, { "type": "number", "minimum": 2.2 }] }`)).to.eql([]);
  });

  test("a required property with different values", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "oneOf": [
        { "type": "object", "required": ["kind"], "properties": { "kind": { "const": "a" } } },
        { "type": "object", "required": ["kind"], "properties": { "kind": { "const": "b" } } }
      ]
    }`)).to.eql([message]);
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "oneOf": [
        { "type": "object", "properties": { "kind": { "const": "a" } } },
        { "type": "object", "properties": { "kind": { "const": "b" } } }
      ]
    }`)).to.eql([]);
  });

  test("references in the document are followed", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "oneOf": [{ "$ref": "#/$defs/a" }, { "$ref": "#/$defs/b" }],
      "$defs": { "a": { "type": "string" }, "b": { "type": "null" } }
    }`)).to.eql([message]);
  });

  test("schemas that could match the same value aren't reported", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "type": "integer" }, { "type": "number" }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "type": "string" }, { "type": "number" }, { "enum": ["a", null] }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "maximum": 3 }, { "minimum": 5 }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "required": ["a"] }, { "required": ["b"] }] }`)).to.eql([]);
  });

  test("what isn't known isn't reported", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "type": "string", "pattern": "^a" }, { "type": "string", "pattern": "^b" }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "$ref": "https://example.com/other" }, { "type": "string" }] }`)).to.eql([]);
  });

  test("a schema that applies itself in anyOf", async () => {
    const itself = `"$defs": { "s": { "anyOf": [{ "$ref": "#/$defs/s" }, { "type": "string" }] } }`;
    expect(await reasons(`{ "$schema": "${draft2020}", ${itself}, "oneOf": [{ "$ref": "#/$defs/s" }, { "type": "number" }] }`)).to.eql([]);
  });

  test("schemas that only exclude each other with the other keywords", async () => {
    const message = "The other keywords don't allow a value that matches more than one schema in 'oneOf', so 'anyOf' means the same";
    const oneOf = `"oneOf": [{ "properties": { "kind": { "const": "a" } } }, { "properties": { "kind": { "const": "b" } } }]`;
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "object", "required": ["kind"], ${oneOf} }`)).to.eql([message]);
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "string", "oneOf": [{ "minLength": 5 }, { "maxLength": 3 }] }`)).to.eql([message]);
    expect(await reasons(`{ "$schema": "${draft2020}", "$ref": "#/$defs/a", ${oneOf}, "$defs": { "a": { "type": "object", "required": ["kind"] } } }`)).to.eql([message]);
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "type": "object" }, { "required": ["kind"] }], ${oneOf} }`)).to.eql([message]);

    // An object without `kind`, and a value that isn't an object
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "object", ${oneOf} }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "required": ["kind"], ${oneOf} }`)).to.eql([]);
    // The other keywords allow nothing on their own
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "object", "allOf": [false], ${oneOf} }`)).to.eql([]);
    // In draft-07, what's next to a reference is ignored
    expect(await reasons(`{ "$schema": "http://json-schema.org/draft-07/schema#", "$ref": "#/definitions/a", ${oneOf}, "definitions": { "a": { "type": "object", "required": ["kind"] } } }`)).to.eql([]);
  });

  test("a oneOf that allows nothing isn't reported", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [false, false] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [false, { "not": {} }] }`)).to.eql([]);
  });

  test("one schema isn't reported", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "type": "string" }] }`)).to.eql([]);
  });

  test("anyOf and allOf aren't reported", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "type": "string" }, { "type": "number" }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "type": "string" }, { "type": "number" }] }`)).to.eql([]);
  });

  test("properties named like the keyword", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "oneOf": { "enum": [[true, false]] } } }`)).to.eql([]);
  });

  test("draft-04", async () => {
    expect(await reasons(`{ "$schema": "http://json-schema.org/draft-04/schema#", "oneOf": [{ "type": "string" }, { "type": "number" }] }`)).to.eql([message]);
  });

  test("it's in the recommended preset as a warning", async () => {
    const { default: recommended } = await import("../recommended.js");
    expect(recommended.plugins?.some((plugin) => Array.isArray(plugin) && plugin[0] === exclusiveOneOf && plugin[1]?.[0] === "warn")).to.equal(true);
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(exclusiveOneOf)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
