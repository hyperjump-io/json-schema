import { describe, test, expect } from "vitest";
import { unified } from "unified";
import { VFile } from "vfile";
import { rejsonParse, Hyperjump } from "@hyperjump/browser";
import { jsonSchemaConfig } from "../../json-schema.js";
import { SchemaRegistry } from "../../registry/schema-registry.js";
import { jsonSchemaResolve } from "../../schema/resolve.js";
import { draft04Dialect } from "../../dialects/draft-04/index.js";
import { draft202012Dialect } from "../../dialects/draft-2020-12/index.js";
import { linter } from "../test-linter.js";
import invalidDefaultOrExample from "./invalid-default-or-example.js";

const draft2020 = "https://json-schema.org/draft/2020-12/schema";
const uri = "https://example.com/schemas/a.schema.json";

const invalidDefault = "'type' rejects the 'default' value";
const invalidExample = "'type' rejects this example";

describe("invalid-default-or-example", () => {
  test("an invalid default", async () => {
    const json = `{ "$schema": "${draft2020}", "type": "integer", "default": "not-an-integer" }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql([invalidDefault]);
    expect(file.messages[0].ruleId).to.equal("invalid-default-or-example");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    const value = `"not-an-integer"`;
    const offset = json.indexOf(value);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: offset + 1, offset },
      end: { line: 1, column: offset + value.length + 1, offset: offset + value.length }
    });
  });

  test("a default with a property name more than once is its last one", async () => {
    // The parser warns about the name too
    /** @type (json: string) => Promise<(string | undefined)[]> */
    const ruleIds = async (json) => (await lint(json)).messages.map((message) => message.ruleId);

    expect(await ruleIds(`{ "$schema": "${draft2020}", "maxProperties": 1, "default": { "a": 1, "a": 2 } }`)).to.eql(["duplicate-property-name"]);
    expect(await ruleIds(`{ "$schema": "${draft2020}", "properties": { "a": { "const": 1 } }, "default": { "a": 1, "a": 2 } }`)).to.eql(["duplicate-property-name", "invalid-default-or-example"]);
  });

  test("a valid default", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "integer", "default": 1 }`)).to.eql([]);
  });

  test("each invalid example", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "integer", "examples": [42, "a", 1.5] }`)).to.eql([invalidExample, invalidExample]);
  });

  test("more than one keyword rejects the value", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "string", "minLength": 3, "pattern": "^b", "default": "a" }`)).to.eql(["'minLength' and 'pattern' reject the 'default' value"]);
  });

  test("in a subschema", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "type": "object",
      "properties": { "flag": { "type": "boolean", "default": "maybe" } },
      "default": { "flag": "maybe" }
    }`)).to.eql([invalidDefault, "'properties' rejects the 'default' value"]);
  });

  test("a definition's default is checked where it's used", async () => {
    const used = `{
      "$schema": "${draft2020}",
      "properties": { "first": { "$ref": "#/$defs/name" }, "short": { "$ref": "#/$defs/name", "maxLength": 3 } },
      "$defs": { "name": { "type": "string", "default": "unknown" } }
    }`;
    const file = await lint(used);
    expect(file.messages.map((message) => message.reason)).to.eql(["'maxLength' rejects the 'default' value from '$ref'"]);
    expect(file.messages[0].place).to.have.nested.property("start.offset", used.indexOf(`"maxLength"`));
  });

  test("a schema with its own default doesn't get a definition's", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "properties": { "short": { "$ref": "#/$defs/name", "maxLength": 3, "default": "Al" } },
      "$defs": { "name": { "type": "string", "default": "unknown" } }
    }`)).to.eql([]);
  });

  test("a default through more than one schema is reported at the first that rejects it", async () => {
    /** @type (short: string, nickname: string) => string */
    const json = (short, nickname) => `{
      "$schema": "${draft2020}",
      "properties": { "short": { "$ref": "#/$defs/nickname", ${short} } },
      "$defs": {
        "nickname": { "$ref": "#/$defs/name", ${nickname} },
        "name": { "type": "string", "default": "unknown" }
      }
    }`;
    expect(await reasons(json(`"maxLength": 3`, `"title": "Nickname"`))).to.eql(["'maxLength' rejects the 'default' value from '$ref'"]);
    expect(await reasons(json(`"pattern": "^A"`, `"maxLength": 5`))).to.eql(["'maxLength' rejects the 'default' value from '$ref'"]);
  });

  test("examples from a definition", async () => {
    /** @type (examples: string) => string */
    const json = (examples) => `{
      "$schema": "${draft2020}",
      "$ref": "#/$defs/base",
      "required": ["name"],
      "$defs": { "base": { "type": "object", "examples": ${examples} } }
    }`;
    expect(await reasons(json(`[{ "name": "Al" }, {}]`))).to.eql(["'required' rejects an example from '$ref'"]);
    expect(await reasons(json(`[{ "id": 1 }, {}]`))).to.eql(["'required' rejects 2 examples from '$ref'"]);
  });

  test("a default from a definition in another document", async () => {
    const file = new VFile(`{ "$schema": "${draft2020}", "$ref": "https://example.com/name", "maxLength": 5 }`);
    const name = `{ "$schema": "${draft2020}", "type": "string", "default": "unknown" }`;
    const session = new Hyperjump({
      ...jsonSchemaConfig({ dialects: [draft202012Dialect] }),
      registry: new SchemaRegistry([{ schema: name, retrievalUri: "https://example.com/name" }])
    });
    const processor = unified()
      .use(rejsonParse, { url: uri })
      .use(jsonSchemaResolve, { session })
      .use(invalidDefaultOrExample);
    await processor.run(processor.parse(file), file);
    expect(file.messages.map((message) => message.reason)).to.eql(["'maxLength' rejects the 'default' value from '$ref'"]);
  });

  test("what the schema references counts", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "$defs": { "a": { "minimum": 10 } }, "$ref": "#/$defs/a", "default": 5 }`)).to.eql(["'$ref' rejects the 'default' value"]);
  });

  test("a default that a schema applying it with allOf rejects", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "type": "integer",
      "maximum": 10,
      "allOf": [{ "minimum": 0, "default": 20 }]
    }`)).to.eql([
      "'maximum' rejects the 'default' value from 'allOf/0'"
    ]);
  });

  test("a default that a schema referencing it rejects", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "properties": {
        "count": { "$ref": "#/$defs/count", "maximum": 10 }
      },
      "$defs": {
        "count": { "type": "integer", "default": 20 }
      }
    }`)).to.eql([
      "'maximum' rejects the 'default' value from '$ref'"
    ]);
  });

  test("an example that the outermost schema rejects", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "type": "object",
      "required": ["a"],
      "anyOf": [{ "allOf": [{ "examples": [{ "a": 1 }, { "b": 1 }] }] }]
    }`)).to.eql([
      "'required' rejects an example from 'anyOf/0'"
    ]);
  });

  test("a default the schemas applying it allow", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "integer", "allOf": [{ "minimum": 0, "default": 5 }] }`)).to.eql([]);
  });

  test("a default in not or if isn't checked against the schema around it", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "type": "integer",
      "not": { "type": "integer", "default": 5 },
      "if": { "minimum": 0, "default": "a" },
      "then": { "maximum": 10 }
    }`)).to.eql([]);
  });

  test("an invalid default is only reported against its own schema", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "type": "integer", "allOf": [{ "minimum": 0, "default": -1 }] }`)).to.eql(["'minimum' rejects the 'default' value"]);
  });

  test("a value that might be valid isn't reported", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "$ref": "https://example.com/nope", "default": 5 }`)).to.eql([]);
  });

  test("properties named like the keywords", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "properties": { "default": { "type": "string" }, "examples": { "type": "string" } } }`)).to.eql([]);
  });

  test("draft-04", async () => {
    expect(await reasons(`{ "$schema": "http://json-schema.org/draft-04/schema#", "type": "string", "default": 1 }`)).to.eql([invalidDefault]);
  });

  test("draft-04 doesn't have examples", async () => {
    expect(await reasons(`{ "$schema": "http://json-schema.org/draft-04/schema#", "type": "string", "examples": [1] }`)).to.eql([]);
  });

  test("unevaluatedItems", async () => {
    expect(await reasons(`{
      "$schema": "${draft2020}",
      "prefixItems": [{ "type": "integer" }],
      "unevaluatedItems": { "type": "string" },
      "examples": [[1, "a"], [1, 2]]
    }`)).to.eql(["'unevaluatedItems' rejects this example"]);
  });

  test("without the schema in a registry", async () => {
    const file = new VFile({ path: "/schemas/a.schema.json", value: `{ "$schema": "${draft2020}", "type": "integer", "default": "a" }` });
    await linter()
      .use(invalidDefaultOrExample)
      .process(file);
    expect(file.messages.map((message) => message.reason)).to.eql([invalidDefault]);
  });
});

/**
 * Lint with the schema in the session's registry, as the CLI has every
 * schema in the working directory
 *
 * @type (json: string) => Promise<VFile>
 */
const lint = async (json) => {
  const jsonSchema = jsonSchemaConfig({ dialects: [draft04Dialect, draft202012Dialect] });
  const session = new Hyperjump({ ...jsonSchema, registry: new SchemaRegistry([{ schema: json, retrievalUri: uri }]) });

  const file = new VFile(json);
  const processor = unified()
    .use(rejsonParse, { url: uri })
    .use(jsonSchemaResolve, { session })
    .use(invalidDefaultOrExample);
  await processor.run(processor.parse(file), file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
