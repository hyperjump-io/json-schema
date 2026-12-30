import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import redundantSchema from "./redundant-schema.js";

const draft2020 = "https://json-schema.org/draft/2020-12/schema";

describe("redundant-schema", () => {
  test("a schema in anyOf that allows nothing another doesn't", async () => {
    const json = `{ "$schema": "${draft2020}", "minimum": 5, "anyOf": [{ "maximum": 3 }, { "maximum": 4 }] }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql(["This schema has no effect, because 'anyOf/1' allows everything it allows"]);
    expect(file.messages[0].ruleId).to.equal("redundant-schema");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    const offset = json.indexOf(`{ "maximum": 3 }`);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: offset + 1, offset },
      end: { line: 1, column: offset + 17, offset: offset + 16 }
    });
  });

  test("a schema in allOf that allows everything another does", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "maximum": 3 }, { "maximum": 4 }] }`)).to.eql([
      "This schema has no effect, because it allows everything 'allOf/0' allows"
    ]);
  });

  test("every schema another makes redundant is reported", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "type": "integer" }, { "type": "number" }, { "const": 1.5 }] }`)).to.eql([
      "This schema has no effect, because 'anyOf/1' allows everything it allows",
      "This schema has no effect, because 'anyOf/1' allows everything it allows"
    ]);
  });

  test("of schemas that allow the same, the later one is reported", async () => {
    const defs = `"$defs": { "a": { "type": "string" } }`;
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "$ref": "#/$defs/a" }, { "type": "string" }], ${defs} }`)).to.eql([
      "This schema has no effect, because 'anyOf/0' allows everything it allows"
    ]);
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "$ref": "#/$defs/a" }, { "type": "string" }], ${defs} }`)).to.eql([
      "This schema has no effect, because it allows everything 'allOf/0' allows"
    ]);
  });

  test("types, limits, values, and required properties are compared", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "type": "string", "maxLength": 3 }, { "type": "string" }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "type": "string", "maxLength": 3 }, { "maxLength": 4 }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "type": "string" }, { "type": ["number", "null"], "minimum": 0 }, { "minimum": 0 }] }`)).to.have.length(2);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "enum": ["a", "b"] }, { "type": "string" }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "const": 3 }, { "minimum": 0, "maximum": 5 }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "required": ["a", "b"] }, { "required": ["a"] }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "minimum": 1, "maximum": 5 }, { "minimum": 0 }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [false, { "type": "string" }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [true, { "type": "string" }] }`)).to.have.length(1);
  });

  test("schemas that allow different values aren't reported", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "type": "string" }, { "type": "number" }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "maximum": 3 }, { "minimum": 5 }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "maxLength": 3 }, { "maximum": 4 }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "minimum": 1 }, { "maximum": 5 }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "enum": ["a", 1] }, { "type": "string" }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "required": ["a"] }, { "required": ["b"] }] }`)).to.eql([]);
  });

  test("what isn't known isn't reported", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "pattern": "^a$" }, { "pattern": "^a" }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "multipleOf": 4 }, { "multipleOf": 2 }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "$ref": "https://example.com/other" }, { "type": "string" }] }`)).to.eql([]);
  });

  test("subschemas are compared", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "items": {
        "anyOf": [{ "type": "array", "items": { "type": "integer" } }, { "type": "array", "items": { "type": "number" } }]
      }
    }`)).to.have.length(1);
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "items": {
        "anyOf": [{ "type": "array", "items": { "type": "string" } }, { "type": "array", "items": { "type": "number" } }]
      }
    }`)).to.eql([]);
  });

  test("references in the document are followed", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "anyOf": [{ "$ref": "#/$defs/small" }, { "$ref": "#/$defs/number" }],
      "$defs": {
        "small": { "allOf": [{ "$ref": "#/$defs/number" }], "maximum": 3 },
        "number": { "type": "number" }
      }
    }`)).to.eql(["This schema has no effect, because 'anyOf/1' allows everything it allows"]);
  });

  test("schemas that refer to themselves", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "anyOf": [{ "$ref": "#/$defs/a" }, { "$ref": "#/$defs/b" }],
      "$defs": {
        "a": { "type": "array", "items": { "$ref": "#/$defs/a" }, "maxItems": 3 },
        "b": { "type": "array", "items": { "$ref": "#/$defs/b" } }
      }
    }`)).to.eql([]);
  });

  test("a schema that annotates isn't reported", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "title": "Small", "maximum": 3 }, { "maximum": 4 }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "type": "string", "format": "email", "maxLength": 3 }, { "type": "string" }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "maximum": 3 }, { "title": "Large", "maximum": 4 }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "items": { "anyOf": [{ "items": { "title": "a" }, "maxItems": 3 }, { "maxItems": 4 }] } }`)).to.eql([]);
  });

  test("a schema that allows the same as one that annotates is reported", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "type": "string", "format": "email" }, { "type": "string" }] }`)).to.eql([
      "This schema has no effect, because 'anyOf/0' allows everything it allows"
    ]);
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "type": "string" }, { "type": "string", "title": "a" }] }`)).to.eql([
      "This schema has no effect, because it allows everything 'allOf/1' allows"
    ]);
  });

  test("a schema that evaluates properties or items is reported if nothing reads what's evaluated", async () => {
    const schemas = `[{ "type": "object", "properties": { "a": { "type": "string" } } }, { "type": "object" }]`;
    expect(await reasons(`{ "$schema": "${draft2020}", "items": { "anyOf": ${schemas} } }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "items": { "anyOf": ${schemas}, "unevaluatedProperties": false } }`)).to.eql([]);
    // Another document could apply the root with `unevaluatedProperties`
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": ${schemas} }`)).to.eql([]);
  });

  test("a schema that applies itself in oneOf", async () => {
    const itself = `"$defs": { "s": { "oneOf": [{ "$ref": "#/$defs/s" }, { "type": "string" }] } }`;
    expect(await reasons(`{ "$schema": "${draft2020}", ${itself}, "anyOf": [{ "$ref": "#/$defs/s" }, { "not": { "$ref": "#/$defs/s" } }] }`)).to.eql([]);
  });

  test("a schema that applies the keyword's schema isn't why another is redundant", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "items": { "$ref": "#/$defs/s" }, "$defs": { "s": { "anyOf": [{ "$ref": "#/$defs/s" }, { "type": "string" }] } } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "items": { "$ref": "#/$defs/s" }, "$defs": { "s": { "allOf": [{ "$ref": "#/$defs/s" }, { "type": "string" }] } } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "items": { "$ref": "#/$defs/s" }, "$defs": { "s": { "anyOf": [{ "$ref": "#/$defs/t" }, { "type": "string" }] }, "t": { "allOf": [{ "$ref": "#/$defs/s" }] } } }`)).to.eql([]);
    // The schema that applies it is redundant itself
    expect(await reasons(`{ "$schema": "${draft2020}", "items": { "$ref": "#/$defs/s" }, "$defs": { "s": { "anyOf": [{ "$ref": "#/$defs/s" }, true] } } }`)).to.eql([
      "This schema has no effect, because 'anyOf/1' allows everything it allows"
    ]);
    // Applying it to property names doesn't depend on the other schemas
    expect(await reasons(`{ "$schema": "${draft2020}", "items": { "$ref": "#/$defs/s" }, "$defs": { "s": { "anyOf": [{ "propertyNames": { "$ref": "#/$defs/s" } }, { "type": "string" }] } } }`)).to.eql([
      "This schema has no effect, because 'anyOf/0' allows everything it allows"
    ]);
  });

  test("a schema something could refer to isn't reported", async () => {
    const string = `{ "type": "string" }`;
    const short = `"type": "string", "maxLength": 3`;
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [${string}, { "$id": "https://example.com/short", ${short} }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [${string}, { "$anchor": "short", ${short} }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [${string}, { "$dynamicAnchor": "short", ${short} }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [${string}, { ${short} }], "properties": { "a": { "$ref": "#/anyOf/1" } } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [${string}, { ${short}, "$defs": { "a": {} } }], "properties": { "a": { "$ref": "#/anyOf/1/$defs/a" } } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [${string}, { ${short}, "$defs": { "a": {} } }] }`)).to.have.length(1);
  });

  test("of schemas that allow the same, the one nothing could refer to is reported", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "type": "string" }, { "$anchor": "string", "$ref": "#/$defs/a" }], "$defs": { "a": { "type": "string" } } }`)).to.eql([
      "This schema has no effect, because 'anyOf/1' allows everything it allows"
    ]);
  });

  test("a copy in allOf", async () => {
    const json = `{ "$schema": "${draft2020}", "allOf": [{ "type": "string" }, { "type": "string" }] }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql(["This schema is already in 'allOf', so it has no effect"]);
    expect(file.messages[0].ruleId).to.equal("redundant-schema");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    const offset = json.lastIndexOf(`{ "type": "string" }`);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: offset + 1, offset },
      end: { line: 1, column: offset + 21, offset: offset + 20 }
    });
  });

  test("a copy in anyOf", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "type": "integer" }, { "type": "integer" }, { "type": "string" }] }`)).to.eql([
      "This schema is already in 'anyOf', so it has no effect"
    ]);
  });

  test("a copy that's written differently", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "minimum": 1, "type": "integer" }, { "type": "integer", "minimum": 1.0 }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [true, {}] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "const": 1 }, { "enum": [1] }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "$comment": "a" }, { "$comment": "b" }] }`)).to.have.length(1);
  });

  test("a copy with subschemas that are written differently", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "items": { "type": "string" } }, { "items": { "type": ["string"] } }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "items": { "type": "string" } }, { "items": { "type": "number" } }] }`)).to.eql([]);
  });

  test("copies of a reference, written differently", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "$id": "https://example.com/a",
      "anyOf": [{ "$ref": "#/$defs/b" }, { "$ref": "https://example.com/a#/$defs/b" }],
      "$defs": { "b": { "type": "string" } }
    }`)).to.have.length(1);
  });

  test("copies that refer to themselves", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "anyOf": [{ "$ref": "#/$defs/b" }, { "$ref": "#/$defs/c" }],
      "$defs": {
        "b": { "items": { "$ref": "#/$defs/b" } },
        "c": { "items": { "$ref": "#/$defs/c" } }
      }
    }`)).to.have.length(1);
  });

  test("copies that refer to themselves in different ways", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "anyOf": [{ "$ref": "#/$defs/b" }, { "$ref": "#/$defs/c" }],
      "$defs": {
        "b": { "items": { "$ref": "#/$defs/b" } },
        "c": { "items": { "$ref": "#/$defs/d" } },
        "d": { "items": { "$ref": "#/$defs/e" } },
        "e": { "items": { "$ref": "#/$defs/c" } }
      }
    }`)).to.have.length(1);
  });

  test("a copy among many schemas", async () => {
    const schemas = Array.from({ length: 50 }, (_, index) => ({ type: "object", properties: { kind: { const: index } }, required: ["kind"] }));
    const anyOf = [...schemas, { required: ["kind"], properties: { kind: { enum: [7] } }, type: "object" }, { type: "object" }];
    expect(await reasons(JSON.stringify({ $schema: draft2020, anyOf }))).to.have.length(1);
  });

  test("annotations from different keywords aren't the same", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "title": "a" }, { "description": "a" }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "title": "a" }, { "title": "b" }] }`)).to.eql([]);
  });

  test("a copy in a subschema", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "items": { "anyOf": [false, false] } }`)).to.have.length(1);
  });

  // Each applies the list through a resource with its own dynamic anchor,
  // so they're a list of strings and a list of numbers
  test("schemas that apply the same schema with different dynamic scopes", async () => {
    const defs = `{"list": {"$id": "https://example.com/list", "type": "array", "items": {"$dynamicRef": "#T"}, "$defs": {"T": {"$dynamicAnchor": "T"}}}, "strings": {"$id": "https://example.com/strings", "$ref": "list#", "$defs": {"T": {"$dynamicAnchor": "T", "type": "string"}}}, "numbers": {"$id": "https://example.com/numbers", "$ref": "list#", "$defs": {"T": {"$dynamicAnchor": "T", "type": "number"}}}}`;
    expect(await reasons(`{ "$schema": "${draft2020}", "$id": "https://example.com/root", "anyOf": [{ "$ref": "strings#" }, { "$ref": "numbers#" }], "$defs": ${defs} }`)).to.eql([]);
  });

  test("schemas in one resource that has a dynamic anchor", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "$dynamicAnchor": "T", "anyOf": [{ "$ref": "#/$defs/a" }, { "$ref": "#/$defs/b" }], "$defs": { "a": { "items": { "$dynamicRef": "#T" } }, "b": { "items": { "$dynamicRef": "#T" } } } }`)).to.have.length(1);
  });

  // Leaving out the one with the anchor would break the reference
  test("the earlier schema is the copy if something could refer to the later one", async () => {
    const json = `{ "$schema": "https://json-schema.org/draft/2020-12/schema", "properties": { "a": { "$ref": "#name" } }, "allOf": [{ "type": "object" }, { "$anchor": "name", "type": "object" }] }`;
    const file = await lint(json);
    expect(file.messages).to.have.length(1);
    const offset = json.indexOf(`{ "type": "object" }`);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: offset + 1, offset },
      end: { line: 1, column: offset + 21, offset: offset + 20 }
    });
  });

  test("a schema with a resource, a definition something refers to, or a dynamic anchor isn't left out", async () => {
    expect(await reasons(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{ "$id": "https://example.com/a", "type": "string" }, { "$id": "https://example.com/b", "type": "string" }] }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "$ref": "#/anyOf/1/$defs/x", "anyOf": [{ "type": "string" }, { "type": "string", "$defs": { "x": { "type": "number" } } }] }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{ "$dynamicAnchor": "T", "type": "string" }, { "$dynamicAnchor": "U", "type": "string" }] }`)).to.eql([]);
  });

  test("a copy that annotates, or can't be compared", async () => {
    for (const schema of [`{ "title": "a", "type": "string" }`, `{ "$ref": "https://example.com/unknown" }`]) {
      expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [${schema}, ${schema}] }`)).to.eql(["This schema is already in 'anyOf', so it has no effect"]);
    }
  });

  test("copies that another schema makes redundant", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "anyOf": [{ "type": "integer" }, { "type": "integer" }, { "type": "number" }] }`)).to.eql([
      "This schema has no effect, because 'anyOf/2' allows everything it allows",
      "This schema is already in 'anyOf', so it has no effect"
    ]);
  });

  test("oneOf isn't reported", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "oneOf": [{ "type": "integer" }, { "type": "number" }] }`)).to.eql([]);
  });

  test("properties named like the keywords", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "allOf": { "enum": [[true, {}]] }, "anyOf": { "const": [false, {}] } } }`)).to.eql([]);
  });

  test("draft-04", async () => {
    expect(await reasons(`{ "$schema": "http://json-schema.org/draft-04/schema#", "anyOf": [{ "maximum": 3, "exclusiveMaximum": true }, { "maximum": 3 }] }`)).to.have.length(1);
  });

  // The keyword's value is an error, so what the schema allows isn't known
  test("a schema with a keyword whose value isn't valid", async () => {
    expect(await reasons(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "allOf": [{ "type": "string" }, { "type": "string", "pattern": "[" }] }`)).to.eql(["Expected a regular expression"]);
    expect(await reasons(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{ "type": "string", "pattern": "[" }, { "type": "string" }] }`)).to.eql(["Expected a regular expression"]);
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(redundantSchema)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
