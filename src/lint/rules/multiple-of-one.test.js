import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import multipleOfOne from "./multiple-of-one.js";

const draft04 = "http://json-schema.org/draft-04/schema#";
const draft202012 = "https://json-schema.org/draft/2020-12/schema";

const useInteger = "'multipleOf': 1 only allows integers, which 'type' can say with 'integer' instead of 'number'";
const noEffect = "'multipleOf': 1 has no effect, because 'type' only allows integers";

describe("multiple-of-one", () => {
  test("with type number", async () => {
    const file = await lint(`{ "$schema": "${draft202012}", "type": "number", "multipleOf": 1 }`);
    expect(file.messages.map((message) => message.reason)).to.eql([useInteger]);
    expect(file.messages[0].ruleId).to.equal("multiple-of-one");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: 80, offset: 79 },
      end: { line: 1, column: 95, offset: 94 }
    });
  });

  test("with type integer", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "type": "integer", "multipleOf": 1 }`)).to.eql([noEffect]);
  });

  test("with number and integer", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "type": ["number", "integer"], "multipleOf": 1 }`)).to.eql([useInteger]);
  });

  test("with number and other types", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "type": ["number", "string"], "multipleOf": 1 }`)).to.eql([useInteger]);
  });

  test("written as 1.0", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "type": "integer", "multipleOf": 1.0 }`)).to.eql([noEffect]);
  });

  test("without type", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "multipleOf": 1 }`)).to.eql([]);
  });

  test("with a type that doesn't allow numbers", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "type": "string", "multipleOf": 1 }`)).to.eql([]);
  });

  test("other values", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "type": "number", "multipleOf": 2 }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft202012}", "type": "number", "multipleOf": 0.5 }`)).to.eql([]);
  });

  test("in draft-04", async () => {
    expect(await reasons(`{ "$schema": "${draft04}", "type": "number", "multipleOf": 1 }`)).to.eql([useInteger]);
  });

  test("a type in another schema", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "multipleOf": 1, "$ref": "#/$defs/a", "$defs": { "a": { "type": "integer" } } }`)).to.eql([
      "'multipleOf': 1 has no effect, because 'type' in '$ref' only allows integers"
    ]);
    // The other schema can be for other uses too
    expect(await reasons(`{ "$schema": "${draft202012}", "multipleOf": 1, "$ref": "#/$defs/a", "$defs": { "a": { "type": "number" } } }`)).to.eql([]);
  });

  test("in a subschema", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "items": { "type": "integer", "multipleOf": 1 } }`)).to.eql([noEffect]);
  });

  test("a property named multipleOf", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "type": "object", "properties": { "multipleOf": { "const": 1 } } }`)).to.eql([]);
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(multipleOfOne)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
