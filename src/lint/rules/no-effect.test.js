import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import noEffect from "./no-effect.js";

const draft04 = "http://json-schema.org/draft-04/schema#";
const draft07 = "http://json-schema.org/draft-07/schema#";
const draft201909 = "https://json-schema.org/draft/2019-09/schema";
const draft202012 = "https://json-schema.org/draft/2020-12/schema";

describe("no-effect", () => {
  test("properties: {}", async () => {
    const file = await lint(`{ "$schema": "${draft202012}", "properties": {} }`);
    expect(file.messages.map((message) => message.reason)).to.eql(["'properties' has no effect"]);
    expect(file.messages[0].ruleId).to.equal("no-effect");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: 62, offset: 61 },
      end: { line: 1, column: 78, offset: 77 }
    });
  });

  test("empty objects and arrays", async () => {
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "properties": {},
      "patternProperties": {},
      "dependentRequired": {},
      "dependentSchemas": {},
      "required": [],
      "allOf": [{}]
    }`)).to.eql([
      "'properties' has no effect",
      "'patternProperties' has no effect",
      "'dependentRequired' has no effect",
      "'dependentSchemas' has no effect",
      "'required' has no effect",
      "'allOf' has no effect"
    ]);
  });

  test("empty dependencies", async () => {
    expect(await reasons(`{ "$schema": "${draft07}", "dependencies": {} }`)).to.eql(["'dependencies' has no effect"]);
    expect(await reasons(`{ "$schema": "${draft04}", "dependencies": {} }`)).to.eql(["'dependencies' has no effect"]);
  });

  test("a reference that leads back to itself does something that isn't known", async () => {
    expect(await reasons(`{ "$schema": "${draft07}", "properties": { "a": { "$ref": "#/properties/a" } } }`)).to.eql([]);
    expect(await reasons(`{
      "$schema": "${draft04}",
      "properties": { "a": { "$ref": "#/definitions/b" } },
      "definitions": { "b": { "$ref": "#/definitions/c" }, "c": { "$ref": "#/definitions/b" } }
    }`)).to.eql([]);
  });

  test("lower limits", async () => {
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "minLength": 0,
      "minItems": 0,
      "minProperties": 0,
      "contains": { "type": "string" },
      "minContains": 1
    }`)).to.eql([
      "'minLength' has no effect",
      "'minItems' has no effect",
      "'minProperties' has no effect",
      "'minContains' has no effect"
    ]);
  });

  test("false flags", async () => {
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "uniqueItems": false,
      "readOnly": false,
      "writeOnly": false,
      "deprecated": false
    }`)).to.eql([
      "'uniqueItems' has no effect",
      "'readOnly' has no effect",
      "'writeOnly' has no effect",
      "'deprecated' has no effect"
    ]);
    expect(await reasons(`{ "$schema": "${draft04}", "maximum": 5, "exclusiveMaximum": false, "minimum": 1, "exclusiveMinimum": false }`)).to.eql([
      "'exclusiveMaximum' has no effect",
      "'exclusiveMinimum' has no effect"
    ]);
  });

  test("a schema with no effect", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": {}, "anyOf": [{ "$comment": "a" }], "not": {} }`)).to.eql([
      "'propertyNames' has no effect",
      "'anyOf' has no effect"
    ]);
  });

  test("dependentSchemas whose schemas have no effect", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "dependentSchemas": { "a": true } }`)).to.eql(["'dependentSchemas' has no effect"]);
  });

  test("a sibling that's read is used", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "properties": {}, "additionalProperties": false }`)).to.eql([
      "'properties' has no effect"
    ]);
    expect(await reasons(`{ "$schema": "${draft202012}", "properties": { "a": true }, "additionalProperties": false }`)).to.eql([]);
  });

  test("marks nothing reads in a group that isn't open", async () => {
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "properties": {
        "foo": { "properties": { "a": true }, "patternProperties": { "^b": {} }, "prefixItems": [true] }
      }
    }`)).to.eql([
      "'properties' has no effect",
      "'patternProperties' has no effect",
      "'prefixItems' has no effect"
    ]);
  });

  test("marks something in the group reads", async () => {
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "properties": {
        "foo": { "allOf": [{ "properties": { "a": true } }], "unevaluatedProperties": false }
      }
    }`)).to.eql([]);
  });

  test("marks in an open group", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "properties": { "a": true } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft202012}", "$defs": { "foo": { "properties": { "a": true } } } }`)).to.eql([]);
  });

  test("marks every property nothing reads", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "properties": { "foo": { "additionalProperties": true } } }`)).to.eql(["'additionalProperties' has no effect"]);
    expect(await reasons(`{ "$schema": "${draft202012}", "additionalProperties": true }`)).to.eql(["'additionalProperties' has no effect"]);
  });

  // Rules about these keywords report them, and say why
  test("a keyword without effect because of its siblings", async () => {
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "properties": {
        "foo": {
          "if": { "type": "string" },
          "contentSchema": { "type": "string" },
          "contains": { "type": "string" },
          "minContains": 0
        }
      }
    }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft201909}", "additionalItems": false }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft201909}", "items": { "type": "string" }, "additionalItems": true }`)).to.eql([]);
  });

  test("an unknown keyword", async () => {
    expect(await reasons(`{ "$schema": "${draft07}", "foo": 1 }`)).to.eql([]);
  });

  test("a reference to a schema with no effect", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "$ref": "#/$defs/a", "$defs": { "a": {} } }`)).to.eql(["'$ref' has no effect"]);
    expect(await reasons(`{ "$schema": "${draft202012}", "allOf": [{ "$ref": "#/$defs/a" }], "$defs": { "a": true } }`)).to.eql([
      "'allOf' has no effect"
    ]);
    expect(await reasons(`{ "$schema": "${draft07}", "allOf": [{ "$ref": "#/definitions/a" }], "definitions": { "a": {} } }`)).to.eql(["'allOf' has no effect"]);
    expect(await reasons(`{ "$schema": "${draft07}", "allOf": [{ "$ref": "#/definitions/%61" }], "definitions": { "a": {} } }`)).to.eql(["'allOf' has no effect"]);
    expect(await reasons(`{ "$schema": "${draft07}", "allOf": [{ "$ref": "#/definitions/b" }], "definitions": { "a": {}, "b": { "$ref": "#/definitions/%61" } } }`)).to.eql(["'allOf' has no effect"]);
  });

  test("a reference to a schema with an effect", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "$ref": "#/$defs/a", "$defs": { "a": { "type": "string" } } }`)).to.eql([]);
  });

  test("a reference that can't be followed", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "$ref": "https://example.com/unknown" }`)).to.eql([]);
  });

  test("a reference that applies itself", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "$defs": { "a": { "allOf": [{ "$ref": "#/$defs/a" }] } } }`)).to.eql([]);
  });

  test("an annotation in a subschema", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "allOf": [{ "title": "a" }] }`)).to.eql([]);
  });

  test("an empty required in draft-04 is a schema error", async () => {
    const file = await lint(`{ "$schema": "${draft04}", "required": [] }`);
    expect(file.messages.filter((message) => message.ruleId === "no-effect")).to.eql([]);
  });

  test("values with an effect", async () => {
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "properties": { "foo": true },
      "required": ["foo"],
      "minLength": 1,
      "uniqueItems": true,
      "readOnly": true,
      "exclusiveMaximum": 0,
      "multipleOf": 1
    }`)).to.eql([]);
  });

  test("in a subschema", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "properties": { "foo": { "minItems": 0 } } }`)).to.eql([
      "'minItems' has no effect"
    ]);
  });

  test("a property named like the keyword", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "properties": { "properties": {}, "minLength": { "type": "number" } } }`)).to.eql([]);
  });

  test("marks every item or property nothing reads", async () => {
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "prefixItems": [{ "type": "string" }],
      "items": true,
      "unevaluatedItems": {},
      "unevaluatedProperties": true
    }`)).to.eql(["'items' has no effect", "'unevaluatedItems' has no effect", "'unevaluatedProperties' has no effect"]);
    expect(await reasons(`{ "$schema": "${draft201909}", "items": [{ "type": "string" }], "additionalItems": true }`)).to.eql(["'additionalItems' has no effect"]);
    expect(await reasons(`{ "$schema": "${draft07}", "items": {} }`)).to.eql(["'items' has no effect"]);
    expect(await reasons(`{ "$schema": "${draft202012}", "$defs": { "foo": { "additionalProperties": { "$ref": "#/$defs/a" } }, "a": {} } }`)).to.eql(["'additionalProperties' has no effect"]);
  });

  test("marks every property something reads", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "allOf": [{ "additionalProperties": true }], "unevaluatedProperties": false }`)).to.eql([]);
  });

  test("a schema for every property that has an effect", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "additionalProperties": { "type": "string" } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft202012}", "additionalProperties": { "title": "a" } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft07}", "additionalProperties": { "$ref": "#/additionalProperties" } }`)).to.eql([]);
  });

  test("an empty then or else", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "if": { "required": ["a"] }, "then": {} }`)).to.eql(["'then' has no effect"]);
    expect(await reasons(`{ "$schema": "${draft202012}", "if": { "required": ["a"] }, "then": { "$ref": "#/$defs/a" }, "else": { "$comment": "todo" }, "$defs": { "a": {} } }`)).to.eql([
      "'then' has no effect",
      "'else' has no effect"
    ]);
    expect(await reasons(`{ "$schema": "${draft202012}", "if": { "required": ["a"] }, "then": { "title": "a" }, "else": false }`)).to.eql([]);
  });

  test("without if, then-else-without-if reports then", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "then": {} }`)).to.eql([]);
  });

  test("an empty schema next to one that isn't", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "allOf": [{}, { "minLength": 1 }] }`)).to.eql(["This schema has no effect, because every value is valid against it"]);
    expect(await reasons(`{ "$schema": "${draft202012}", "dependentSchemas": { "a": {}, "b": { "required": ["c"] } } }`)).to.eql(["This schema has no effect, because every value is valid against it"]);
    expect(await reasons(`{ "$schema": "https://json-schema.org/v1", "conditional": [{ "required": ["a"] }, {}, { "required": ["b"] }] }`)).to.eql(["This schema has no effect, because every value is valid against it"]);
    expect(await reasons(`{ "$schema": "https://json-schema.org/v1", "propertyDependencies": { "a": { "b": {}, "c": { "required": ["d"] } } } }`)).to.eql(["This schema has no effect, because every value is valid against it"]);
  });

  test("an empty schema that decides what's valid", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "anyOf": [{}, { "minLength": 1 }], "oneOf": [{}, { "minLength": 1 }], "not": {}, "contains": {} }`)).to.eql([]);
  });

  test("something a reference finds, or could", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "allOf": [{}, { "$anchor": "a" }], "properties": { "b": { "$ref": "#/allOf/0" } } }`)).to.eql(["'$ref' has no effect"]);
  });

  test("what's in something with no effect isn't reported", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "if": { "required": ["a"] }, "then": { "properties": {}, "allOf": [{}] } }`)).to.eql(["'then' has no effect"]);
  });

  test("a draft-07 reference is reported where it is, not what it refers to", async () => {
    const json = `{ "$schema": "${draft07}", "if": { "required": ["a"] }, "then": { "$ref": "#/definitions/a" }, "allOf": [{ "$ref": "#/definitions/a" }, { "minLength": 1 }], "definitions": { "a": {} } }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql(["'then' has no effect", "This schema has no effect, because every value is valid against it"]);
    expect(file.messages.map((message) => message.column)).to.eql([json.indexOf(`"then"`) + 1, json.indexOf(`{ "$ref"`, json.indexOf(`"allOf"`)) + 1]);
  });

  // The keyword's value is an error, so what the schema allows isn't known
  test("a schema with a keyword whose value isn't valid", async () => {
    expect(await reasons(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "type": "string", "allOf": [{ "pattern": "[" }] }`)).to.eql(["Expected a regular expression"]);
  });

  // Without it, `required-property-not-defined` reports the property
  test("properties that only says a required property can have any value", async () => {
    expect(await reasons(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "properties": { "p": { "type": "object", "properties": { "name": true }, "required": ["name"] } } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "properties": { "p": { "type": "object", "patternProperties": { "^n": {} }, "required": ["name"] } } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "properties": { "p": { "type": "object", "properties": { "name": true }, "allOf": [{ "required": ["name"] }] } } }`)).to.eql([]);
  });

  test("a required property that something else defines", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "properties": { "p": { "type": "object", "properties": { "name": true }, "allOf": [{ "properties": { "name": { "type": "string" } } }], "required": ["name"] } } }`)).to.eql(["'properties' has no effect"]);
    expect(await reasons(`{ "$schema": "${draft202012}", "required": ["name"], "properties": { "name": { "type": "string" } }, "allOf": [{ "additionalProperties": true }] }`)).to.eql(["'additionalProperties' has no effect"]);
    expect(await reasons(`{ "$schema": "${draft202012}", "required": ["name"], "additionalProperties": true }`)).to.eql([]);
  });

  test("properties that only says a property that isn't required can have any value", async () => {
    expect(await reasons(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "properties": { "p": { "type": "object", "properties": { "other": true }, "required": ["name"] } } }`)).to.eql(["'properties' has no effect"]);
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(noEffect)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
