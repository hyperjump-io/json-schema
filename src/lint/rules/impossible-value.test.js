import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import impossibleValue from "./impossible-value.js";

const draft04 = "http://json-schema.org/draft-04/schema#";
const draft202012 = "https://json-schema.org/draft/2020-12/schema";

describe("impossible-value", () => {
  test("an enum value an assertion rejects", async () => {
    const file = await lint(`{ "$schema": "${draft202012}", "enum": [10, 5], "multipleOf": 2 }`);
    expect(file.messages.map((message) => message.reason)).to.eql([
      "'multipleOf' rejects this value, so it's never valid"
    ]);
    expect(file.messages[0].ruleId).to.equal("impossible-value");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: 75, offset: 74 },
      end: { line: 1, column: 76, offset: 75 }
    });
  });

  test("a const value", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "const": "a", "minLength": 2 }`)).to.eql([
      "'minLength' rejects the 'const' value, so nothing is valid"
    ]);
  });

  test("a pattern only valid without the u flag", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "enum": ["ab", "a&b"], "pattern": "^[^\\\\&]*$" }`)).to.eql([
      "'pattern' rejects this value, so it's never valid"
    ]);
  });

  test("a const value enum rejects", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "const": "c", "enum": ["a", "b"] }`)).to.eql([
      "'enum' rejects the 'const' value, so nothing is valid"
    ]);
  });

  test("more than one assertion", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "enum": ["a"], "minLength": 2, "maxLength": 0, "pattern": "^b" }`)).to.eql([
      "'minLength', 'maxLength', and 'pattern' reject this value, so it's never valid"
    ]);
  });

  test("values every assertion allows", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "enum": ["one", "two"], "minLength": 3 }`)).to.eql([]);
  });

  test("objects", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "enum": [{ "a": 1 }, { "b": 1 }], "required": ["a"] }`)).to.eql([
      "'required' rejects this value, so it's never valid"
    ]);
  });

  test("dependentRequired", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "const": { "a": 1 }, "dependentRequired": { "a": ["b"] } }`)).to.eql([
      "'dependentRequired' rejects the 'const' value, so nothing is valid"
    ]);
  });

  test("a draft-04 exclusive limit", async () => {
    expect(await reasons(`{ "$schema": "${draft04}", "enum": [4, 5], "maximum": 5, "exclusiveMaximum": true }`)).to.eql([
      "'maximum' rejects this value, so it's never valid"
    ]);
  });

  test("values type doesn't allow", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "type": "string", "enum": ["a", null] }`)).to.eql([
      "This value is null, which 'type' doesn't allow, so it's never valid"
    ]);
    expect(await reasons(`{ "$schema": "${draft202012}", "type": "integer", "enum": ["1", 2, "3"] }`)).to.eql([
      "This value is a string, which 'type' doesn't allow, so it's never valid",
      "This value is a string, which 'type' doesn't allow, so it's never valid"
    ]);
    expect(await reasons(`{ "$schema": "${draft202012}", "type": "integer", "enum": [1, 1.0, 1.5] }`)).to.eql([
      "This value is a number that isn't an integer, which 'type' doesn't allow, so it's never valid"
    ]);
    expect(await reasons(`{ "$schema": "${draft202012}", "type": "object", "enum": [{ "a": 1 }, [1]] }`)).to.eql([
      "This value is an array, which 'type' doesn't allow, so it's never valid"
    ]);
    expect(await reasons(`{ "$schema": "${draft04}", "type": "number", "enum": ["1"] }`)).to.have.length(1);
  });

  test("a const value type doesn't allow", async () => {
    const json = `{ "$schema": "${draft202012}", "type": "integer", "const": 1.5 }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql([
      "The 'const' value is a number that isn't an integer, which 'type' doesn't allow, so nothing is valid"
    ]);
    expect(file.messages[0].column).to.equal(json.indexOf("1.5") + 1);
  });

  test("a value type and another keyword reject", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "type": "string", "const": 1, "enum": ["a"] }`)).to.eql([
      "'type' and 'enum' reject the 'const' value, so nothing is valid"
    ]);
  });

  test("values type allows", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "type": ["number", "null"], "enum": [1.5, null] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft202012}", "enum": ["a", null] }`)).to.eql([]);
  });

  test("in a subschema", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "items": { "enum": [-1, 1], "minimum": 0 } }`)).to.eql([
      "'minimum' rejects this value, so it's never valid"
    ]);
  });

  test("applicators", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "enum": [{ "a": 1 }, { "a": "x" }], "properties": { "a": { "type": "integer" } } }`)).to.eql([
      "'properties' rejects this value, so it's never valid"
    ]);
    expect(await reasons(`{ "$schema": "${draft202012}", "const": 3, "anyOf": [{ "multipleOf": 2 }, { "maximum": 2 }] }`)).to.eql([
      "'anyOf' rejects the 'const' value, so nothing is valid"
    ]);
  });

  test("unevaluatedProperties gets what the keywords next to it mark", async () => {
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "enum": [{ "a": 1 }, { "b": 1 }],
      "properties": { "a": true },
      "unevaluatedProperties": false
    }`)).to.eql([
      "'unevaluatedProperties' rejects this value, so it's never valid"
    ]);
  });

  test("values and what rejects them in different schemas that have to pass", async () => {
    /** @type (keywords: string) => Promise<string[]> */
    const inSchema = (keywords) => reasons(`{ "$schema": "${draft202012}", ${keywords} }`);

    // It's reported once, not once for each
    expect(await inSchema(`"allOf": [{ "const": "a" }, { "const": "b" }]`)).to.eql(["'const' in 'allOf' rejects the value of 'const' in 'allOf', so nothing is valid"]);
    expect(await inSchema(`"allOf": [{ "enum": ["a", "b"] }, { "enum": ["c"] }]`)).to.eql(["'enum' in 'allOf' rejects every value of 'enum' in 'allOf', so nothing is valid"]);
    expect(await inSchema(`"allOf": [{ "const": "a" }, { "type": "number" }]`)).to.eql(["'type' in 'allOf' rejects the value of 'const' in 'allOf', so nothing is valid"]);
    expect(await inSchema(`"minLength": 2, "$ref": "#/$defs/a", "$defs": { "a": { "enum": ["a", "b"] } }`)).to.eql(["'minLength' rejects every value of 'enum' in '$ref', so nothing is valid"]);
    expect(await inSchema(`"minLength": 2, "pattern": "^b", "allOf": [{ "enum": ["b", "aa"] }]`)).to.eql(["'minLength' and 'pattern' reject every value of 'enum' in 'allOf', so nothing is valid"]);
  });

  test("verb agreement when rejecting keywords share a label", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "allOf": [{ "enum": [1, 2] }, { "minimum": 10 }, { "minimum": 20 }] }`)).to.eql(["'minimum' in 'allOf' rejects every value of 'enum' in 'allOf', so nothing is valid"]);
    expect(await reasons(`{ "$schema": "${draft202012}", "allOf": [{ "enum": [1, 2] }, { "minimum": 10 }, { "minimum": 20 }, { "maximum": 0 }] }`)).to.eql(["'minimum' in 'allOf' and 'maximum' in 'allOf' reject every value of 'enum' in 'allOf', so nothing is valid"]);
  });

  test("an enum in an applied schema with a value that's allowed", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "allOf": [{ "enum": ["a", "b"] }, { "enum": ["b", "c"] }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft202012}", "anyOf": [{ "const": "a" }, { "const": "b" }] }`)).to.eql([]);
  });

  test("a value rejected in the applied schema it's in is only reported there", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "$ref": "#/$defs/a", "$defs": { "a": { "const": "a", "minLength": 2 } } }`)).to.eql(["'minLength' rejects the 'const' value, so nothing is valid"]);
    expect(await reasons(`{ "$schema": "${draft202012}", "$ref": "#/$defs/a", "$defs": { "a": { "allOf": [{ "const": "a" }, { "const": "b" }] } } }`)).to.have.length(1);
  });

  test("a branch and what's around it", async () => {
    /** @type (keywords: string) => Promise<string[]> */
    const inSchema = (keywords) => reasons(`{ "$schema": "${draft202012}", ${keywords} }`);

    // Values in the branch
    expect(await inSchema(`"type": "string", "anyOf": [{ "const": 1 }, { "minLength": 1 }]`)).to.eql(["'type' rejects the value of 'const' in 'anyOf/0', so 'anyOf/0' never matches"]);
    expect(await inSchema(`"minLength": 2, "oneOf": [{ "enum": ["a", "b"] }, {}]`)).to.eql(["'minLength' rejects every value of 'enum' in 'oneOf/0', so 'oneOf/0' never matches"]);
    expect(await inSchema(`"minLength": 2, "allOf": [{ "anyOf": [{ "const": "a" }, {}] }]`)).to.eql(["'minLength' rejects the value of 'const' in 'anyOf/0' in 'allOf', so 'anyOf/0' in 'allOf' never matches"]);
    expect(await inSchema(`"anyOf": [{ "const": "a" }, { "const": "b" }], "oneOf": [{ "const": "b" }, { "const": "c" }]`)).to.eql([
      "'oneOf' rejects the value of 'const' in 'anyOf/0', so 'anyOf/0' never matches",
      "'anyOf' rejects the value of 'const' in 'oneOf/1', so 'oneOf/1' never matches"
    ]);

    // Values around it
    expect(await inSchema(`"$ref": "#/$defs/a", "anyOf": [{ "pattern": "^c" }, {}], "$defs": { "a": { "enum": ["a", "b"] } }`)).to.eql(["'pattern' in 'anyOf/0' rejects every value of 'enum' in '$ref', so 'anyOf/0' never matches"]);
    expect(await inSchema(`"enum": ["a", "b"], "anyOf": [{ "const": "c" }, {}]`)).to.eql(["'enum' rejects the value of 'const' in 'anyOf/0', so 'anyOf/0' never matches"]);
  });

  test("a branch that can match, or that's reported another way", async () => {
    /** @type (keywords: string) => Promise<string[]> */
    const inSchema = (keywords) => reasons(`{ "$schema": "${draft202012}", ${keywords} }`);

    expect(await inSchema(`"enum": ["a", "b"], "oneOf": [{ "const": "a" }, { "enum": ["b", "c"] }]`)).to.eql([]);
    // No branch matches
    expect(await inSchema(`"const": "a", "anyOf": [{ "type": "number" }, { "type": "null" }]`)).to.eql(["'anyOf' rejects the 'const' value, so nothing is valid"]);
    // The branch's own
    expect(await inSchema(`"type": "number", "anyOf": [{ "const": "a", "minLength": 2 }, {}]`)).to.eql(["'minLength' rejects the 'const' value, so nothing is valid"]);
    // Both are in the applied schema
    expect(await inSchema(`"$ref": "#/$defs/a", "$defs": { "a": { "type": "string", "anyOf": [{ "const": 1 }, {}] } }`)).to.have.length(1);
  });

  test("a keyword that might reject a value isn't reported", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "enum": [1], "$ref": "https://example.com/nope" }`)).to.eql([]);
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(impossibleValue)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
