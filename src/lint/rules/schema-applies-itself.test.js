import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import schemaAppliesItself from "./schema-applies-itself.js";

const draft2020 = "https://json-schema.org/draft/2020-12/schema";
const draft07 = "http://json-schema.org/draft-07/schema#";

const always = "This reference makes a schema apply itself to the same value, so validating never ends";
const sometimes = "This reference can make a schema apply itself to the same value, and validating never ends when it does";

describe("schema-applies-itself", () => {
  test("a reference to the schema it's in", async () => {
    const json = `{ "$schema": "${draft2020}", "$ref": "#" }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql([always]);
    expect(file.messages[0].ruleId).to.equal("schema-applies-itself");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    const offset = json.indexOf(`"$ref"`);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: offset + 1, offset },
      end: { line: 1, column: offset + 12, offset: offset + 11 }
    });
  });

  test("through allOf, oneOf, and not", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "$ref": "#" }] }`)).to.eql([always]);
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "type": "string" }, { "$ref": "#" }] }`)).to.eql([always]);
    expect(await reasons(`{ "$schema": "${draft2020}", "not": { "$ref": "#" } }`)).to.eql([always]);
    expect(await reasons(`{ "$schema": "${draft2020}", "if": { "$ref": "#" }, "then": true }`)).to.eql([always]);
  });

  test("schemas that apply each other are reported once", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "$ref": "#/$defs/a",
      "$defs": { "a": { "$ref": "#/$defs/b" }, "b": { "$ref": "#/$defs/a" } }
    }`)).to.eql([always]);
  });

  test("only for some values", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "type": "string" }, { "$ref": "#" }] }`)).to.eql([sometimes]);
    expect(await reasons(`{ "$schema": "${draft2020}", "if": { "type": "object" }, "then": { "$ref": "#" } }`)).to.eql([sometimes]);
    expect(await reasons(`{ "$schema": "${draft2020}", "dependentSchemas": { "a": { "$ref": "#" } } }`)).to.eql([sometimes]);
  });

  test("the first schema of anyOf is always applied", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "$ref": "#" }, { "type": "string" }] }`)).to.eql([always]);
  });

  test("a schema that applies itself to a property, an item, or a name isn't one", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "child": { "$ref": "#" } } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "items": { "$ref": "#" } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "additionalProperties": { "$ref": "#" }, "contains": { "$ref": "#" } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "propertyNames": { "$ref": "#" } }`)).to.eql([]);
  });

  test("a reference to another schema isn't one", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "$ref": "#/$defs/a", "$defs": { "a": { "type": "string" } } }`)).to.eql([]);
  });

  test("a dynamic reference isn't followed", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "$dynamicAnchor": "a", "$dynamicRef": "#a" }`)).to.eql([]);
  });

  test("in draft-07, where a schema with $ref is the reference", async () => {
    expect(await reasons(`{ "$schema": "${draft07}", "allOf": [{ "$ref": "#" }] }`)).to.eql([always]);
    expect(await reasons(`{ "$schema": "${draft07}", "properties": { "a": { "$ref": "#" } } }`)).to.eql([]);
  });

  test("it's reported at the reference", async () => {
    /** @type (schema: string) => Promise<string[]> */
    const places = async (schema) => {
      const { messages } = await lint(schema);
      return messages.map(({ place }) => {
        const { start, end } = /** @type any */ (place);
        return schema.slice(start.offset, end.offset);
      });
    };

    const required = `{ "required": ["a"] }`;
    expect(await places(`{ "$schema": "${draft2020}", "if": ${required}, "then": { "$ref": "#" } }`)).to.eql([`"$ref": "#"`]);
    expect(await places(`{ "$schema": "${draft2020}", "allOf": [{ "anyOf": [${required}, { "$ref": "#" }] }] }`)).to.eql([`"$ref": "#"`]);
    expect(await places(`{ "$schema": "${draft07}", "allOf": [{ "oneOf": [${required}, { "$ref": "#" }] }] }`)).to.eql([`{ "$ref": "#" }`]);
    // Each reference that leads back is one to fix
    expect(await places(`{ "$schema": "${draft2020}", "allOf": [{ "$ref": "#" }, { "$ref": "#", "minLength": 1 }] }`)).to.eql([`"$ref": "#"`, `"$ref": "#"`]);
    // The first of the references that lead back to each other
    expect(await places(`{
      "$schema": "${draft2020}",
      "$defs": { "a": { "allOf": [{ "$ref": "#/$defs/b" }] }, "b": { "allOf": [{ "$ref": "#/$defs/a" }] } }
    }`)).to.eql([`"$ref": "#/$defs/b"`]);
  });

  test("in draft-07, a reference to itself", async () => {
    const json = `{ "$schema": "${draft07}", "properties": { "a": { "$ref": "#/properties/a" } } }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql([always]);
    const offset = json.indexOf(`{ "$ref"`);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: offset + 1, offset },
      end: { line: 1, column: offset + 29, offset: offset + 28 }
    });
  });

  test("in draft-07, references that lead back to each other are reported once", async () => {
    expect(await reasons(`{
      "$schema": "${draft07}",
      "definitions": { "a": { "$ref": "#/definitions/b" }, "b": { "$ref": "#/definitions/a" } }
    }`)).to.eql([always]);
  });

  test("in draft-07, a reference that only leads to a reference to itself isn't reported", async () => {
    const json = `{
      "$schema": "${draft07}",
      "properties": { "a": { "$ref": "#/definitions/b" } },
      "definitions": { "b": { "$ref": "#/definitions/b" } }
    }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql([always]);
    expect(file.messages[0].place).to.have.nested.property("start.offset", json.indexOf(`{ "$ref": "#/definitions/b" } }\n`));
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(schemaAppliesItself)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
