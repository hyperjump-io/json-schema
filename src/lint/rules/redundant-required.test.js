import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import redundantRequired from "./redundant-required.js";

const draft04 = "http://json-schema.org/draft-04/schema#";
const draft07 = "http://json-schema.org/draft-07/schema#";
const draft202012 = "https://json-schema.org/draft/2020-12/schema";

const noEffect = "'b' is already required, so requiring it here has no effect";

describe("redundant-required", () => {
  test("a dependent property that's required", async () => {
    const file = await lint(`{ "$schema": "${draft202012}", "required": ["b"], "dependentRequired": { "a": ["b", "c"] } }`);
    expect(file.messages.map((message) => message.reason)).to.eql([noEffect]);
    expect(file.messages[0].ruleId).to.equal("redundant-required");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: 110, offset: 109 },
      end: { line: 1, column: 113, offset: 112 }
    });
  });

  test("dependent properties that aren't required", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "required": ["c"], "dependentRequired": { "a": ["b"] } }`)).to.eql([]);
  });

  test("without required", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "dependentRequired": { "a": ["b"] } }`)).to.eql([]);
  });

  test("a dependency on a required property", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "required": ["a", "b"], "dependentRequired": { "a": ["b"] } }`)).to.eql([]);
  });

  test("dependencies in draft-07", async () => {
    expect(await reasons(`{ "$schema": "${draft07}", "required": ["b"], "dependencies": { "a": ["b"], "c": { "required": ["b"] } } }`)).to.eql([noEffect, noEffect]);
  });

  test("dependencies in draft-04", async () => {
    expect(await reasons(`{ "$schema": "${draft04}", "required": ["b"], "dependencies": { "a": ["b"] } }`)).to.eql([noEffect]);
  });

  test("in a subschema", async () => {
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "properties": { "foo": { "required": ["b"], "dependentRequired": { "a": ["b"] } } }
    }`)).to.eql([noEffect]);
  });

  test("required in an allOf", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "allOf": [{ "required": ["b"] }], "dependentRequired": { "a": ["b"] } }`)).to.eql([noEffect]);
  });

  test("required by another dependency on the same property", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "dependentRequired": { "a": ["b"] }, "dependentSchemas": { "a": { "required": ["b"] } } }`)).to.eql([]);
  });

  test("schemas that are only sometimes applied", async () => {
    for (const keywords of [
      `"dependentSchemas": { "a": { "required": ["b", "c"] } }`,
      `"if": { "required": ["a"] }, "then": { "required": ["b"] }`,
      `"if": { "required": ["a"] }, "else": { "required": ["b"] }`,
      `"anyOf": [{ "required": ["b"] }, { "required": ["c"] }]`,
      `"oneOf": [{ "required": ["c"] }, { "required": ["b"] }]`,
      `"allOf": [{ "required": ["b"] }]`,
      `"anyOf": [{ "dependentRequired": { "a": ["b"] } }, {}]`,
      `"anyOf": [{ "if": { "required": ["a"] }, "then": { "required": ["b"] } }, {}]`
    ]) {
      expect(await reasons(`{ "$schema": "${draft202012}", "required": ["b"], ${keywords} }`), keywords).to.eql([noEffect]);
    }
  });

  test("schemas that don't apply to the same object, or aren't requirements", async () => {
    for (const keywords of [
      `"properties": { "a": { "required": ["b"] } }`,
      `"not": { "required": ["b", "c"] }`,
      `"if": { "required": ["b"], "minProperties": 2 }, "then": { "required": ["c"] }`
    ]) {
      expect(await reasons(`{ "$schema": "${draft202012}", "required": ["b"], ${keywords} }`), keywords).to.eql([]);
    }
  });

  test("required by a reference", async () => {
    const byRef = "'b' is already required by '$ref', so requiring it here has no effect";
    const defs = `"$defs": { "b": { "required": ["b"] } }`;
    expect(await reasons(`{ "$schema": "${draft202012}", "$ref": "#/$defs/b", "required": ["b", "c"], ${defs} }`)).to.eql([byRef]);
    expect(await reasons(`{ "$schema": "${draft202012}", "$ref": "#/$defs/b", "dependentRequired": { "a": ["b"] }, ${defs} }`)).to.eql([byRef]);
    expect(await reasons(`{ "$schema": "${draft202012}", "allOf": [{ "$ref": "#/$defs/b" }, { "required": ["b"] }], ${defs} }`)).to.eql([
      "'b' is already required by 'allOf', so requiring it here has no effect"
    ]);
    expect(await reasons(`{ "$schema": "${draft202012}", "anyOf": [{ "$ref": "#/$defs/b" }, {}], "required": ["b"], ${defs} }`)).to.eql([]);
  });

  test("a schema that refers to itself", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "required": ["b"], "properties": { "a": { "$ref": "#" } } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft202012}", "required": ["b"], "$ref": "#" }`)).to.eql([]);
  });

  test("two keywords that each require it sometimes", async () => {
    // Without one, the other would be needed
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "anyOf": [{ "required": ["b"] }, { "required": ["b", "c"] }],
      "oneOf": [{ "required": ["b"] }, { "required": ["b", "a"] }]
    }`)).to.eql([]);
  });

  test("a property that depends on itself", async () => {
    const present = "'a' is always present here, so requiring it has no effect";
    expect(await reasons(`{ "$schema": "${draft202012}", "dependentRequired": { "a": ["a", "b"] } }`)).to.eql([present]);
    expect(await reasons(`{ "$schema": "${draft202012}", "dependentSchemas": { "a": { "required": ["a", "b"] } } }`)).to.eql([present]);
  });

  test("a property named dependentRequired", async () => {
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "required": ["b"],
      "properties": { "dependentRequired": { "const": { "a": ["b"] } } }
    }`)).to.eql([]);
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(redundantRequired)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
