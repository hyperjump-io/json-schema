import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import contradictoryRequired from "./contradictory-required.js";

const draft2020 = "https://json-schema.org/draft/2020-12/schema";

describe("contradictory-required", () => {
  test("additionalProperties false", async () => {
    const json = `{ "$schema": "${draft2020}", "properties": { "a": true }, "additionalProperties": false, "required": ["a", "b"] }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql([
      "'b' is required, but 'additionalProperties' doesn't allow it, so no object is valid"
    ]);
    expect(file.messages[0].ruleId).to.equal("contradictory-required");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    const offset = json.indexOf(`"b"`);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: offset + 1, offset },
      end: { line: 1, column: offset + 4, offset: offset + 3 }
    });
  });

  test("a pattern allows it", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "patternProperties": { "^b": true }, "additionalProperties": false, "required": ["b"] }`)).to.eql([]);
  });

  test("false in properties", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "a": false }, "required": ["a"] }`)).to.eql([
      "'a' is required, but 'properties' doesn't allow it, so no object is valid"
    ]);
  });

  test("false in a matching pattern", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "a": true }, "patternProperties": { "^a$": false }, "required": ["a"] }`)).to.eql([
      "'a' is required, but 'patternProperties' doesn't allow it, so no object is valid"
    ]);
  });

  test("allowed", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "a": {} }, "additionalProperties": { "type": "string" }, "required": ["a", "b"] }`)).to.eql([]);
  });

  test("unevaluatedProperties false", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "a": {} }, "unevaluatedProperties": false, "required": ["a", "b"] }`)).to.eql([
      "'b' is required, but 'unevaluatedProperties' doesn't allow it, so no object is valid"
    ]);
  });

  test("unevaluatedProperties false in v1", async () => {
    expect(await reasons(`{ "$schema": "https://json-schema.org/v1", "properties": { "name": {} }, "unevaluatedProperties": false, "required": ["target"] }`)).to.eql([
      "'target' is required, but 'unevaluatedProperties' doesn't allow it, so no object is valid"
    ]);
  });

  test("unevaluatedProperties that allows something", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "unevaluatedProperties": { "type": "string" }, "required": ["a"] }`)).to.eql([]);
  });

  test("unevaluatedProperties false with a property a pattern evaluates", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "patternProperties": { "^a": {} }, "unevaluatedProperties": false, "required": ["ab"] }`)).to.eql([]);
    // A keyword that couldn't be lowered might mark anything
    const notAPattern = `"patternProperties": { "(": {} }`;
    expect(await reasons(`{ "$schema": "${draft2020}", ${notAPattern}, "unevaluatedProperties": false, "required": ["a"] }`)).to.eql(["Expected a regular expression"]);
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ ${notAPattern} }], "unevaluatedProperties": false, "required": ["a"] }`)).to.eql(["Expected a regular expression"]);
    expect(await reasons(`{ "$schema": "${draft2020}", ${notAPattern}, "additionalProperties": false, "required": ["a"] }`)).to.eql(["Expected a regular expression"]);
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ ${notAPattern}, "additionalProperties": false }], "required": ["a"] }`)).to.eql(["Expected a regular expression"]);
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": 3, "additionalProperties": false, "required": ["a"] }`)).to.eql(["Expected an object"]);
    expect(await reasons(`{ "$schema": "${draft2020}", "then": {}, "minContains": 2, "$defs": {}, "title": "a", "unevaluatedProperties": false, "required": ["a"] }`)).to.have.length(1);
  });

  test("unevaluatedProperties false with additionalProperties", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "additionalProperties": {}, "unevaluatedProperties": false, "required": ["a"] }`)).to.eql([]);
  });

  test("unevaluatedProperties false with a property a schema that might pass evaluates", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "properties": { "a": {} } }, {}], "unevaluatedProperties": false, "required": ["a"] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "properties": { "a": {} } }, {}], "unevaluatedProperties": false, "required": ["a"] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "if": { "properties": { "a": {} } }, "unevaluatedProperties": false, "required": ["a"] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "if": {}, "then": { "properties": { "a": {} } }, "unevaluatedProperties": false, "required": ["a"] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "if": false, "else": { "properties": { "a": {} } }, "unevaluatedProperties": false, "required": ["a"] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "dependentSchemas": { "b": { "properties": { "a": {} } } }, "unevaluatedProperties": false, "required": ["a"] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "anyOf": [{ "$ref": "#/$defs/a" }] }], "unevaluatedProperties": false, "required": ["a"], "$defs": { "a": { "properties": { "a": {} } } } }`)).to.eql([]);
  });

  test("unevaluatedProperties false with a property no schema that might pass evaluates", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "properties": { "a": {} } }, { "$ref": "#/$defs/c" }], "unevaluatedProperties": false, "required": ["b"], "$defs": { "c": { "properties": { "c": {} } } } }`)).to.eql([
      "'b' is required, but 'unevaluatedProperties' doesn't allow it, so no object is valid"
    ]);
  });

  test("unevaluatedProperties false with a schema in not", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "not": { "properties": { "a": {} } }, "unevaluatedProperties": false, "required": ["a"] }`)).to.eql([
      "'a' is required, but 'unevaluatedProperties' doesn't allow it, so no object is valid"
    ]);
  });

  test("unevaluatedProperties false with what isn't known", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "$dynamicRef": "#a", "unevaluatedProperties": false, "required": ["a"], "$defs": { "a": { "$dynamicAnchor": "a" } } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "$ref": "https://example.com/not-found", "unevaluatedProperties": false, "required": ["a"] }`)).to.eql([]);
  });

  test("unevaluatedProperties false with a schema that applies itself", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "$ref": "#" }, {}], "unevaluatedProperties": false, "required": ["a"] }`)).to.eql([
      "'a' is required, but 'unevaluatedProperties' doesn't allow it, so no object is valid"
    ]);
  });

  test("unevaluatedProperties doesn't see what the schema that applies it evaluates", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "a": {} }, "required": ["a"], "allOf": [{ "unevaluatedProperties": false }] }`)).to.eql([
      "'a' is required, but 'unevaluatedProperties' in 'allOf' doesn't allow it, so no object is valid"
    ]);
  });

  test("unevaluatedProperties sees what the schemas it applies evaluate", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "properties": { "a": {} }, "required": ["a"] }], "unevaluatedProperties": false }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "properties": { "a": {} }, "required": ["b"] }], "unevaluatedProperties": false }`)).to.eql([
      "'b' is required in 'allOf', but 'unevaluatedProperties' doesn't allow it, so no object is valid"
    ]);
  });

  test("in a subschema", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "items": { "additionalProperties": false, "required": ["a"] } }`)).to.have.length(1);
  });

  test("properties named like the keywords", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "required": false, "additionalProperties": true } }`)).to.eql([]);
  });

  test("a schema that no value passes", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "required": ["a"], "properties": { "a": { "type": "string", "const": 1 } } }`)).to.eql([
      "'a' is required, but 'properties' doesn't allow it, so no object is valid"
    ]);
  });

  test("v1's requireAllExcept", async () => {
    expect(await reasons(`{
      "$schema": "https://json-schema.org/v1",
      "properties": { "a": false, "b": true },
      "requireAllExcept": ["b"]
    }`)).to.eql([
      "'a' is required, but 'properties' doesn't allow it, so no object is valid"
    ]);
  });

  test("draft-04", async () => {
    expect(await reasons(`{ "$schema": "http://json-schema.org/draft-04/schema#", "additionalProperties": false, "required": ["a"] }`)).to.have.length(1);
  });

  test("required in allOf", async () => {
    const json = `{ "$schema": "${draft2020}", "properties": { "a": true }, "additionalProperties": false, "allOf": [{ "required": ["b"] }] }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql([
      "'b' is required in 'allOf', but 'additionalProperties' doesn't allow it, so no object is valid"
    ]);
    expect(/** @type any */ (file.messages[0].place).start.offset).to.equal(json.indexOf(`"allOf"`));
  });

  test("required behind $ref", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "additionalProperties": false, "$ref": "#/$defs/b", "$defs": { "b": { "required": ["b"] } } }`)).to.eql([
      "'b' is required in '$ref', but 'additionalProperties' doesn't allow it, so no object is valid"
    ]);
  });

  test("not allowed in allOf", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "required": ["b"], "allOf": [{ "properties": { "a": true }, "additionalProperties": false }] }`)).to.eql([
      "'b' is required, but 'additionalProperties' in 'allOf' doesn't allow it, so no object is valid"
    ]);
  });

  test("required and not allowed in the same applied schema is reported there", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "additionalProperties": false, "required": ["b"] }] }`)).to.eql([
      "'b' is required, but 'additionalProperties' doesn't allow it, so no object is valid"
    ]);
  });

  test("a branch and what's around it", async () => {
    /** @type (keywords: string) => Promise<string[]> */
    const inSchema = (keywords) => reasons(`{ "$schema": "${draft2020}", ${keywords} }`);

    // Required in the branch
    expect(await inSchema(`"properties": { "a": {} }, "additionalProperties": false, "oneOf": [{ "required": ["a"] }, { "required": ["b"] }]`)).to.eql([
      "'b' is required in 'oneOf/1', but 'additionalProperties' doesn't allow it, so no object matches 'oneOf/1'"
    ]);
    // Rejected in the branch
    expect(await inSchema(`"required": ["a"], "anyOf": [{ "properties": { "b": {} }, "additionalProperties": false }, {}]`)).to.eql([
      "'a' is required, but 'additionalProperties' in 'anyOf/0' doesn't allow it, so no object matches 'anyOf/0'"
    ]);
    expect(await inSchema(`"required": ["a"], "anyOf": [{ "properties": { "b": {} }, "unevaluatedProperties": false }, {}]`)).to.eql([
      "'a' is required, but 'unevaluatedProperties' in 'anyOf/0' doesn't allow it, so no object matches 'anyOf/0'"
    ]);
    expect(await inSchema(`"properties": { "a": false }, "allOf": [{ "anyOf": [{ "required": ["a"] }, {}] }]`)).to.eql([
      "'a' is required in 'anyOf/0' in 'allOf', but 'properties' doesn't allow it, so no object matches 'anyOf/0' in 'allOf'"
    ]);

    // Another schema in the `anyOf` might evaluate it
    expect(await inSchema(`"unevaluatedProperties": false, "anyOf": [{ "required": ["a"] }, { "properties": { "a": {} } }]`)).to.eql([]);
  });

  test("a branch isn't reported for what one side says", async () => {
    /** @type (keywords: string) => Promise<string[]> */
    const inSchema = (keywords) => reasons(`{ "$schema": "${draft2020}", ${keywords} }`);

    expect(await inSchema(`"anyOf": [{ "required": ["a"], "properties": { "a": false } }, {}], "properties": { "a": false }`)).to.eql([
      "'a' is required, but 'properties' doesn't allow it, so no object is valid"
    ]);
    expect(await inSchema(`"required": ["a"], "additionalProperties": false, "anyOf": [{ "required": ["a"] }, {}]`)).to.eql([
      "'a' is required, but 'additionalProperties' doesn't allow it, so no object is valid"
    ]);
    // Both are in the applied schema
    expect(await inSchema(`"$ref": "#/$defs/a", "$defs": { "a": { "additionalProperties": false, "anyOf": [{ "required": ["a"] }, {}] } }`)).to.have.length(1);
  });

  test("required by a dependency", async () => {
    /** @type (keywords: string) => Promise<string[]> */
    const inSchema = (keywords) => reasons(`{ "$schema": "${draft2020}", "properties": { "a": {} }, "additionalProperties": false, ${keywords} }`);
    const reason = "'a' requires 'b', but 'additionalProperties' doesn't allow it, so no valid object has 'a'";

    expect(await inSchema(`"dependentRequired": { "a": ["b"] }`)).to.eql([reason]);
    expect(await inSchema(`"dependentSchemas": { "a": { "required": ["b"] } }`)).to.eql([reason]);
    expect(await inSchema(`"dependentRequired": { "a": ["a"] }`)).to.eql([]);
    // The property it depends on isn't allowed either
    expect(await inSchema(`"dependentRequired": { "c": ["b"] }`)).to.eql([]);
    // It's always required
    expect(await inSchema(`"required": ["b"], "dependentRequired": { "a": ["b"] }`)).to.eql([
      "'b' is required, but 'additionalProperties' doesn't allow it, so no object is valid"
    ]);
    expect(await reasons(`{ "$schema": "http://json-schema.org/draft-07/schema#", "properties": { "a": {} }, "additionalProperties": false, "dependencies": { "a": ["b"] } }`)).to.eql([reason]);
  });

  test("required in then or else", async () => {
    /** @type (keywords: string) => Promise<string[]> */
    const inSchema = (keywords) => reasons(`{ "$schema": "${draft2020}", "properties": { "a": {} }, "additionalProperties": false, ${keywords} }`);

    // `additionalProperties` doesn't see what `then` defines
    expect(await inSchema(`"if": { "required": ["a"] }, "then": { "properties": { "b": {} }, "required": ["b"] }`)).to.eql([
      "'b' is required in 'then', but 'additionalProperties' doesn't allow it, so no object matches 'then'"
    ]);
    expect(await inSchema(`"if": { "required": ["a"] }, "else": { "$ref": "#/$defs/b" }, "$defs": { "b": { "required": ["b"] } }`)).to.eql([
      "'b' is required in 'else', but 'additionalProperties' doesn't allow it, so no object matches 'else'"
    ]);
    expect(await inSchema(`"allOf": [{ "if": { "required": ["a"] }, "then": { "required": ["b"] } }]`)).to.eql([
      "'b' is required in 'then' in 'allOf', but 'additionalProperties' doesn't allow it, so no object matches 'then' in 'allOf'"
    ]);
  });

  test("unevaluatedProperties sees what a schema that's sometimes applied evaluates", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "if": { "minProperties": 1 }, "then": { "properties": { "b": {} }, "required": ["b"] }, "unevaluatedProperties": false }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "if": { "minProperties": 1 }, "then": { "required": ["b"] }, "unevaluatedProperties": false }`)).to.eql([
      "'b' is required in 'then', but 'unevaluatedProperties' doesn't allow it, so no object matches 'then'"
    ]);
  });

  test("a schema that's sometimes applied that doesn't allow a required property", async () => {
    // It can be on purpose, to forbid what the condition matches
    expect(await reasons(`{ "$schema": "${draft2020}", "required": ["b"], "dependentSchemas": { "a": { "properties": { "b": false } } } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "required": ["b"], "if": { "required": ["a"] }, "then": { "properties": { "b": false } } }`)).to.eql([]);
  });

  test("propertyNames", async () => {
    const reason = "'user_id' is required, but 'propertyNames' doesn't allow it, so no object is valid";
    for (const propertyNames of [`{ "pattern": "^[a-z]+$" }`, `{ "maxLength": 3 }`, `{ "enum": ["id"] }`, `{ "$ref": "#/$defs/name" }`, "false"]) {
      expect(await reasons(`{
        "$schema": "${draft2020}",
        "required": ["user_id"],
        "propertyNames": ${propertyNames},
        "$defs": { "name": { "pattern": "^[a-z]+$" } }
      }`), propertyNames).to.eql([reason]);
    }
    expect(await reasons(`{ "$schema": "${draft2020}", "required": ["user_id"], "propertyNames": { "pattern": "^[a-z_]+$" } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "required": ["user_id"], "propertyNames": { "$ref": "https://example.com/unknown" } }`)).to.eql([]);
  });

  test("schemas that don't have to pass aren't considered", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "additionalProperties": false, "if": { "required": ["b"] }, "then": {} }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "additionalProperties": false, "not": { "required": ["b"] } }`)).to.eql([]);
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(contradictoryRequired)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
