import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import contradictoryNot from "./contradictory-not.js";

const draft07 = "http://json-schema.org/draft-07/schema#";
const draft2020 = "https://json-schema.org/draft/2020-12/schema";

describe("contradictory-not", () => {
  test("not of what a reference requires", async () => {
    const json = `{ "$schema": "${draft2020}", "not": { "required": ["a"] }, "$ref": "#/$defs/a", "$defs": { "a": { "required": ["a", "b"] } } }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql(["'not' rejects everything that 'required' in '$ref' allows, so nothing is valid"]);
    expect(file.messages[0].ruleId).to.equal("contradictory-not");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    expect(file.messages[0].column).to.equal(json.indexOf(`"not"`) + 1);
  });

  test("one keyword is enough", async () => {
    expect(await inSchema(`"type": "string", "not": { "type": ["string", "null"] }`)).to.eql(["'not' rejects everything that 'type' allows, so nothing is valid"]);
    expect(await inSchema(`"type": "string", "minLength": 5, "not": { "minLength": 3 }`)).to.eql(["'not' rejects everything that 'minLength' allows, so nothing is valid"]);
  });

  test("more than one keyword is needed", async () => {
    expect(await inSchema(`"type": "object", "required": ["a"], "not": { "type": "object", "required": ["a"] }`)).to.eql(["'not' rejects everything the other keywords allow, so nothing is valid"]);
  });

  test("schemas in allOf", async () => {
    expect(await inSchema(`"allOf": [{ "type": "string" }, { "not": { "type": "string" } }]`)).to.eql(["'not' in 'allOf' rejects everything that 'type' in 'allOf' allows, so nothing is valid"]);
  });

  test("draft-07 references", async () => {
    expect(await reasons(`{
      "$schema": "${draft07}",
      "allOf": [{ "$ref": "#/definitions/a" }],
      "not": { "required": ["a"] },
      "definitions": { "a": { "required": ["a"] } }
    }`)).to.eql(["'not' rejects everything that 'required' in 'allOf' allows, so nothing is valid"]);
  });

  test("not that rejects only some values", async () => {
    expect(await inSchema(`"required": ["a"], "not": { "required": ["a", "b"] }`)).to.eql([]);
    expect(await inSchema(`"type": "string", "not": { "const": "a" }`)).to.eql([]);
    expect(await inSchema(`"not": { "type": "string" }`)).to.eql([]);
  });

  test("a branch and what's around it", async () => {
    expect(await inSchema(`"anyOf": [{ "type": "string" }, {}], "not": { "type": "string" }`)).to.eql(["'not' rejects everything that 'type' in 'anyOf/0' allows, so 'anyOf/0' never matches"]);
    expect(await inSchema(`"not": { "required": ["a"] }, "oneOf": [{ "required": ["b"] }, { "required": ["a", "c"] }]`)).to.eql(["'not' rejects everything that 'required' in 'oneOf/1' allows, so 'oneOf/1' never matches"]);
    expect(await inSchema(`"type": "string", "anyOf": [{ "not": { "type": "string" } }, {}]`)).to.eql(["'not' in 'anyOf/0' rejects everything that 'type' allows, so 'anyOf/0' never matches"]);
    expect(await inSchema(`"type": "object", "not": { "type": "object", "required": ["a"] }, "anyOf": [{ "required": ["a"] }, {}]`)).to.eql(["'not' rejects everything the other keywords allow, so 'anyOf/0' never matches"]);
  });

  test("a branch that can match, or that's reported another way", async () => {
    expect(await inSchema(`"not": { "required": ["a", "b"] }, "anyOf": [{ "required": ["a"] }, { "required": ["b"] }]`)).to.eql([]);
    // No branch matches
    expect(await inSchema(`"not": { "type": "string" }, "anyOf": [{ "type": "string" }, { "type": "string", "minLength": 1 }]`)).to.eql(["'not' rejects everything that 'anyOf' allows, so nothing is valid"]);
    // The branch's own
    expect(await inSchema(`"minLength": 1, "anyOf": [{ "type": "string", "not": { "type": "string" } }, {}]`)).to.eql(["'not' rejects everything that 'type' allows, so nothing is valid"]);
    // Both are in the applied schema
    expect(await inSchema(`"$ref": "#/$defs/a", "$defs": { "a": { "type": "string", "anyOf": [{ "not": { "type": "string" } }, {}] } }`)).to.have.length(1);
  });

  test("impossible-value reports const and enum values", async () => {
    expect(await inSchema(`"enum": ["a", "b"], "not": { "enum": ["a", "b"] }`)).to.eql([]);
    expect(await inSchema(`"type": "string", "const": "a", "not": { "type": "string" }`)).to.eql([]);
    expect(await inSchema(`"$ref": "#/$defs/a", "not": { "type": "string" }, "$defs": { "a": { "enum": ["a", "b"] } }`)).to.eql([]);
    expect(await inSchema(`"not": { "type": "string" }, "anyOf": [{ "enum": ["a", "b"] }, {}]`)).to.eql([]);
    expect(await inSchema(`"enum": ["a", "b"], "anyOf": [{ "not": { "type": "string" } }, {}]`)).to.eql([]);

    // Only one of the schemas has values
    expect(await inSchema(`"not": { "type": "string" }, "anyOf": [{ "enum": ["a"] }, { "type": "string" }, {}]`)).to.eql([
      "'not' rejects everything that 'type' in 'anyOf/1' allows, so 'anyOf/1' never matches"
    ]);
  });

  test("a contradiction between the other keywords", async () => {
    // `contradictory-types` reports these
    expect(await inSchema(`"type": "string", "allOf": [{ "type": "number" }], "not": { "minLength": 3 }`)).to.eql([]);
    expect(await inSchema(`"type": "string", "anyOf": [{ "type": "number" }, {}], "not": { "minLength": 3 }`)).to.eql([]);
  });

  test("keywords that allow nothing on their own", async () => {
    // `keyword-allows-nothing` reports these
    expect(await inSchema(`"type": "string", "not": {}`)).to.eql([]);
    expect(await inSchema(`"enum": [], "not": { "type": "string" }`)).to.eql([]);
  });

  test("a contradiction in an applied schema is reported there", async () => {
    const json = `{ "$schema": "${draft2020}", "$ref": "#/$defs/a", "$defs": { "a": { "type": "string", "not": { "type": "string" } } } }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.column)).to.eql([json.indexOf(`"not"`) + 1]);
  });

  test("a recursive reference", async () => {
    expect(await inSchema(`"type": "object", "not": { "$ref": "#" }`)).to.eql([]);
  });
});

/** @type (keywords: string) => Promise<string[]> */
const inSchema = (keywords) => reasons(`{ "$schema": "${draft2020}", ${keywords} }`);

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(contradictoryNot)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
