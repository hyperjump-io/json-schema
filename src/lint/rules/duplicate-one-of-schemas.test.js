import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import duplicateOneOfSchemas from "./duplicate-one-of-schemas.js";

describe("duplicate-one-of-schemas", () => {
  test("a duplicate schema", async () => {
    const json = `{ "$schema": "https://json-schema.org/v1", "oneOf": [{ "type": "string" }, { "type": "number" }, { "type": "string" }] }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql([
      "This schema is already in 'oneOf', so a value it matches always fails 'oneOf'"
    ]);
    expect(file.messages[0].ruleId).to.equal("duplicate-one-of-schemas");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    const offset = json.lastIndexOf(`{ "type": "string" }`);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: offset + 1, offset },
      end: { line: 1, column: offset + 21, offset: offset + 20 }
    });
  });

  test("schemas with keywords in a different order", async () => {
    const file = await lint(`{ "$schema": "https://json-schema.org/v1", "oneOf": [{ "type": "string", "minLength": 1 }, { "minLength": 1, "type": "string" }] }`);
    expect(file.messages).to.have.length(1);
  });

  test("boolean schemas", async () => {
    const file = await lint(`{ "$schema": "https://json-schema.org/v1", "oneOf": [true, true] }`);
    expect(file.messages).to.have.length(1);
  });

  test("the same schemas, written differently", async () => {
    const file = await lint(`{ "$schema": "https://json-schema.org/v1", "oneOf": [true, {}, { "type": "string" }, { "type": ["string"] }] }`);
    expect(file.messages).to.have.length(2);
  });

  test("different schemas", async () => {
    const file = await lint(`{ "$schema": "https://json-schema.org/v1", "oneOf": [true, false, { "type": "string" }, { "type": ["string", "null"] }] }`);
    expect(file.messages).to.eql([]);
  });

  test("in a subschema", async () => {
    const file = await lint(`{ "$schema": "https://json-schema.org/v1", "properties": { "foo": { "oneOf": [{}, {}] } } }`);
    expect(file.messages).to.have.length(1);
  });

  test("a property named oneOf isn't a keyword", async () => {
    const file = await lint(`{ "$schema": "https://json-schema.org/v1", "properties": { "oneOf": {} } }`);
    expect(file.messages).to.eql([]);
  });

  test("references in draft-04", async () => {
    const file = await lint(`{
      "$schema": "http://json-schema.org/draft-04/schema#",
      "definitions": { "a": {} },
      "oneOf": [{ "$ref": "#/definitions/a" }, { "$ref": "#/definitions/a" }]
    }`);
    expect(file.messages).to.have.length(1);
  });

  // Each applies the list through a resource with its own dynamic anchor,
  // so they're a list of strings and a list of numbers
  test("schemas that apply the same schema with different dynamic scopes", async () => {
    const defs = `{"list": {"$id": "https://example.com/list", "type": "array", "items": {"$dynamicRef": "#T"}, "$defs": {"T": {"$dynamicAnchor": "T"}}}, "strings": {"$id": "https://example.com/strings", "$ref": "list#", "$defs": {"T": {"$dynamicAnchor": "T", "type": "string"}}}, "numbers": {"$id": "https://example.com/numbers", "$ref": "list#", "$defs": {"T": {"$dynamicAnchor": "T", "type": "number"}}}}`;
    const file = await lint(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "$id": "https://example.com/root", "oneOf": [{ "$ref": "strings#" }, { "$ref": "numbers#" }], "$defs": ${defs} }`);
    expect(file.messages).to.eql([]);
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(duplicateOneOfSchemas)
    .process(file);
  return file;
};
