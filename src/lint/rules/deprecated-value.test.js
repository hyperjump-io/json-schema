import { describe, test, expect } from "vitest";
import { jsonSchemaConfig } from "../../json-schema.js";
import { v1Dialect, v1DialectUri } from "../../dialects/v1/index.js";
import { draft07Dialect } from "../../dialects/draft-07/index.js";
import { draft202012Dialect } from "../../dialects/draft-2020-12/index.js";
import { unified } from "unified";
import { VFile } from "vfile";
import { rejsonParse } from "@hyperjump/browser";
import { lint } from "../../operations/lint.js";
import { compile } from "../../operations/compile.js";
import { jsonSchemaValidate } from "../../validate/validate.js";
import deprecatedValue from "./deprecated-value.js";

/**
 * @import { Json } from "@hyperjump/browser"
 * @import { VFileMessage } from "vfile-message"
 */

const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect, draft07Dialect, draft202012Dialect] });

/** @type (schema: Record<string, Json>, instance: Json) => Promise<[string, string][]> */
const deprecations = async (schema, instance) => {
  const messages = await lint(jsonSchema, instance, { schema: { $schema: v1DialectUri, ...schema }, plugins: [deprecatedValue] });
  return messages.map(({ message, valueLocation }) => [message, /** @type string */ (valueLocation).replace(/^.*#/, "")]);
};

/** @type (schema: Record<string, Json>, text: string) => Promise<VFileMessage["place"][]> */
const placesInText = async (schema, text) => {
  const compiled = await compile(jsonSchema, { $schema: v1DialectUri, ...schema });
  const file = new VFile(text);
  const processor = unified()
    .use(rejsonParse, { url: "https://example.com/instance.json" })
    .use(jsonSchemaValidate, { compiled, evaluated: true })
    .use(deprecatedValue);
  await processor.run(processor.parse(file), file);
  return file.messages.map(({ place }) => place);
};

describe("deprecated-value", () => {
  test("the message", async () => {
    const results = await lint(jsonSchema, { name: "a", nickname: "b" }, {
      schema: { $schema: v1DialectUri, properties: { nickname: { deprecated: true } } },
      plugins: [deprecatedValue]
    });

    expect(results).toMatchObject([{
      source: "json-schema-lint",
      ruleId: "deprecated-value",
      severity: "warn",
      message: "'nickname' is deprecated",
      valueLocation: expect.stringMatching(/#\/nickname$/),
      helpUrl: "https://hyperjump.io/json-schema/linting/rules/deprecated-value/"
    }]);
  });

  test("a property is reported at its name", async () => {
    expect(await placesInText({ properties: { nickname: { deprecated: true } } }, `{ "nickname": "b" }`)).toMatchObject([
      { start: { column: 3 }, end: { column: 13 } }
    ]);
  });

  test("an item and the whole document", async () => {
    expect(await deprecations({ prefixItems: [true, { deprecated: true }] }, [1, 2])).to.eql([["This value is deprecated", "/1"]]);
    expect(await deprecations({ deprecated: true }, 1)).to.eql([["This value is deprecated", ""]]);
  });

  test("deprecated: false isn't reported", async () => {
    expect(await deprecations({ properties: { a: { deprecated: false } } }, { a: 1 })).to.eql([]);
  });

  test("one schema that says so is enough", async () => {
    expect(await deprecations({ allOf: [{ properties: { a: { deprecated: true } } }, { properties: { a: { deprecated: false } } }] }, { a: 1 })).to.eql([
      ["'a' is deprecated", "/a"]
    ]);
  });

  test("a schema the value doesn't pass doesn't count", async () => {
    /** @type Record<string, Json> */
    const schema = { properties: { a: { anyOf: [{ type: "string", deprecated: true }, { type: "number" }] } } };
    expect(await deprecations(schema, { a: 1 })).to.eql([]);
    expect(await deprecations(schema, { a: "x" })).to.eql([["The value of 'a' is deprecated", "/a"]]);
  });

  test("one deprecated value of a property", async () => {
    /** @type Record<string, Json> */
    const schema = { properties: { status: { anyOf: [{ enum: ["active", "closed"] }, { const: "archived", deprecated: true }] } } };
    expect(await deprecations(schema, { status: "active" })).to.eql([]);
    expect(await deprecations(schema, { status: "archived" })).to.eql([["The value of 'status' is deprecated", "/status"]]);
  });

  describe("whether the property or only its value is deprecated", () => {
    const old = { const: "old", deprecated: true };
    const property = [["'a' is deprecated", "/a"]];
    const value = [["The value of 'a' is deprecated", "/a"]];

    /** @type [string, Record<string, Json>, Json, string[][]][] */
    const cases = [
      ["$ref", { properties: { a: { $ref: "#/$defs/a" } }, $defs: { a: { deprecated: true } } }, { a: "old" }, property],
      ["allOf", { properties: { a: { allOf: [{ type: "string" }, old] } } }, { a: "old" }, property],
      ["anyOf", { properties: { a: { anyOf: [{ enum: ["new"] }, old] } } }, { a: "old" }, value],
      ["oneOf", { properties: { a: { oneOf: [{ const: "new" }, old] } } }, { a: "old" }, value],
      ["a $ref in anyOf", { properties: { a: { anyOf: [{ enum: ["new"] }, { $ref: "#/$defs/a" }] } }, $defs: { a: old } }, { a: "old" }, value],
      ["anyOf in allOf", { properties: { a: { allOf: [{ anyOf: [{ enum: ["new"] }, old] }] } } }, { a: "old" }, value],
      ["then", { properties: { a: { if: { const: "old" }, then: { deprecated: true } } } }, { a: "old" }, value],
      ["dependentSchemas", { properties: { a: { dependentSchemas: { b: { deprecated: true } } } } }, { a: { b: 1 } }, value],
      ["a oneOf around the property", { oneOf: [{ properties: { a: { deprecated: true } }, required: ["a"] }, { required: ["b"] }] }, { a: "old" }, property],
      ["both", { properties: { a: { deprecated: true, anyOf: [{ enum: ["new"] }, old] } } }, { a: "old" }, property],
      [
        "the property only in an alternative that fails",
        { anyOf: [{ properties: { a: { deprecated: true } }, required: ["b"] }, { properties: { a: { anyOf: [{ enum: ["new"] }, old] } } }] },
        { a: "old" },
        value
      ]
    ];

    for (const [name, schema, instance, expected] of cases) {
      test(name, async () => {
        expect(await deprecations(schema, instance)).to.eql(expected);
      });
    }
  });

  test("a deprecated property whose value has a name more than once", async () => {
    const places = await placesInText({ properties: { a: { deprecated: true } } }, `{ "a": { "b": 1, "b": 2 } }`);
    // After the parser's warning about the name
    expect(places.at(-1)).toMatchObject({ start: { column: 3 }, end: { column: 6 } });
  });

  test("a deprecated value is reported at the value", async () => {
    expect(await placesInText({ properties: { a: { anyOf: [{ enum: ["new"] }, { const: "old", deprecated: true }] } } }, `{ "a": "old" }`)).toMatchObject([
      { start: { column: 8 }, end: { column: 13 } }
    ]);
  });

  test("what's in a deprecated value isn't, unless its own schema says so", async () => {
    const schema = { properties: { a: { deprecated: true, properties: { b: true, c: { deprecated: true } } } } };
    expect(await deprecations(schema, { a: { b: 1, c: 2 } })).to.eql([
      ["'a' is deprecated", "/a"],
      ["'c' is deprecated", "/a/c"]
    ]);
  });

  test("in 2020-12, and not in draft-07, which has no deprecated", async () => {
    const instance = { a: 1 };
    const draft202012 = await lint(jsonSchema, instance, { schema: { $schema: "https://json-schema.org/draft/2020-12/schema", properties: { a: { deprecated: true } } }, plugins: [deprecatedValue] });
    expect(draft202012.map(({ message }) => message)).to.eql(["'a' is deprecated"]);

    const draft07 = await lint(jsonSchema, instance, { schema: { $schema: "http://json-schema.org/draft-07/schema#", properties: { a: { deprecated: true } } }, plugins: [deprecatedValue] });
    expect(draft07).to.eql([]);
  });

  test("an invalid instance isn't linted", async () => {
    const results = await lint(jsonSchema, { a: 1 }, { schema: { $schema: v1DialectUri, properties: { a: { deprecated: true, type: "string" } } }, plugins: [deprecatedValue] });
    expect(results.map(({ ruleId }) => ruleId)).to.eql(["https://json-schema.org/keyword/type"]);
  });

  test("schemas aren't linted", async () => {
    expect(await lint(jsonSchema, { $schema: v1DialectUri, deprecated: true }, { plugins: [deprecatedValue] })).to.eql([]);
  });
});
