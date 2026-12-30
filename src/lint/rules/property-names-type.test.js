import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import propertyNamesType from "./property-names-type.js";

const draft06 = "http://json-schema.org/draft-06/schema#";
const draft202012 = "https://json-schema.org/draft/2020-12/schema";

const noEffect = "'type' has no effect in 'propertyNames', because property names are always strings";
const nothingValid = "'type' doesn't allow strings, so no property name is valid, and only objects without properties are";

describe("property-names-type", () => {
  test("type string", async () => {
    const file = await lint(`{ "$schema": "${draft202012}", "propertyNames": { "type": "string", "pattern": "^a" } }`);
    expect(file.messages.map((message) => message.reason)).to.eql([noEffect]);
    expect(file.messages[0].ruleId).to.equal("property-names-type");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: 81, offset: 80 },
      end: { line: 1, column: 97, offset: 96 }
    });
  });

  test("an array with string", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": { "type": ["string", "null"] } }`)).to.eql([noEffect]);
  });

  test("a type without string", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": { "type": "integer" } }`)).to.eql([nothingValid]);
  });

  test("without type", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": { "pattern": "^a" } }`)).to.eql([]);
  });

  test("a boolean schema", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": false }`)).to.eql([]);
  });

  test("type in a schema it is a reference to isn't checked, in draft-07", async () => {
    expect(await reasons(`{
      "$schema": "http://json-schema.org/draft-07/schema#",
      "propertyNames": { "$ref": "#/definitions/name" },
      "properties": { "title": { "$ref": "#/definitions/name" } },
      "definitions": { "name": { "type": "string", "minLength": 1 } }
    }`)).to.eql([]);
  });

  test("a type that allows strings in a schema it references", async () => {
    // It might apply to other values too
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "propertyNames": { "$ref": "#/$defs/name" },
      "$defs": { "name": { "type": "string" } }
    }`)).to.eql([]);
  });

  test("a type without string in a schema it references", async () => {
    const json = `{ "$schema": "${draft202012}", "propertyNames": { "$ref": "#/$defs/id" }, "$defs": { "id": { "type": "integer" } } }`;
    const file = await lint(json);
    const reason = "'type' in '$ref' doesn't allow strings, so no property name is valid, and only objects without properties are";
    expect(file.messages.map((message) => message.reason)).to.eql([reason]);
    expect(file.messages[0].column).to.equal(json.indexOf(`"$ref"`) + 1);

    const draft07 = `{ "$schema": "http://json-schema.org/draft-07/schema#", "propertyNames": { "$ref": "#/definitions/id" }, "definitions": { "id": { "type": "integer" } } }`;
    const file07 = await lint(draft07);
    expect(file07.messages.map((message) => message.reason)).to.eql([reason]);
    expect(file07.messages[0].column).to.equal(draft07.indexOf(`{ "$ref"`) + 1);
  });

  test("schemas written in it", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": { "allOf": [{ "type": "string" }, { "minLength": 1 }] } }`)).to.eql([noEffect]);
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": { "allOf": [{ "type": "integer" }] } }`)).to.eql([nothingValid]);
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": { "anyOf": [{ "type": "integer" }, { "pattern": "^a" }] } }`)).to.eql([
      "'type' doesn't allow strings, so 'anyOf/0' never matches"
    ]);
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "propertyNames": { "oneOf": [{ "pattern": "^a" }, { "$ref": "#/$defs/id" }] },
      "$defs": { "id": { "type": "integer" } }
    }`)).to.eql([
      "'type' in '$ref' doesn't allow strings, so 'oneOf/1' never matches"
    ]);
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": { "not": { "type": "integer" } } }`)).to.eql([]);
  });

  test("a keyword for other types", async () => {
    const minimum = "'minimum' has no effect in 'propertyNames', because it applies only to numbers, and property names are always strings";
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": { "minimum": 3 } }`)).to.eql([minimum]);
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": { "type": ["string", "number"], "minimum": 3 } }`)).to.eql([noEffect, minimum]);
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": { "maxLength": 3, "format": "email", "title": "A" } }`)).to.eql([]);

    // keyword-for-disallowed-type reports it
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": { "type": "string", "minimum": 3 } }`)).to.eql([noEffect]);
  });

  test("a value that isn't a string", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": { "const": 3 } }`)).to.eql([
      "The 'const' value is a number, but property names are always strings, so no property name is valid"
    ]);
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": { "anyOf": [{ "const": 3 }, { "const": "a" }] } }`)).to.eql([
      "The 'const' value is a number, but property names are always strings, so 'anyOf/0' never matches"
    ]);
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": { "enum": ["a", 3, null] } }`)).to.eql([
      "This value is a number, but property names are always strings, so it never matches",
      "This value is null, but property names are always strings, so it never matches"
    ]);

    // impossible-value reports it
    expect(await reasons(`{ "$schema": "${draft202012}", "propertyNames": { "type": "string", "const": 3 } }`)).to.eql([noEffect]);
  });

  test("in draft-06", async () => {
    expect(await reasons(`{ "$schema": "${draft06}", "propertyNames": { "type": "string" } }`)).to.eql([noEffect]);
  });

  test("in a subschema", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "items": { "propertyNames": { "type": "string" } } }`)).to.eql([noEffect]);
  });

  test("a property named propertyNames", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "properties": { "propertyNames": { "type": "string" } } }`)).to.eql([]);
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(propertyNamesType)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
