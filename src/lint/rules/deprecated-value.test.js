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
 */

const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect, draft07Dialect, draft202012Dialect] });

/** @type (schema: Record<string, Json>, instance: Json) => Promise<[string, string][]> */
const deprecations = async (schema, instance) => {
  const messages = await lint(jsonSchema, instance, { schema: { $schema: v1DialectUri, ...schema }, plugins: [deprecatedValue] });
  return messages.map(({ message, valueLocation }) => [message, /** @type string */ (valueLocation).replace(/^.*#/, "")]);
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
    const compiled = await compile(jsonSchema, { $schema: v1DialectUri, properties: { nickname: { deprecated: true } } });
    const file = new VFile(`{ "nickname": "b" }`);
    const processor = unified()
      .use(rejsonParse, { url: "https://example.com/instance.json" })
      .use(jsonSchemaValidate, { compiled, evaluated: true })
      .use(deprecatedValue);
    await processor.run(processor.parse(file), file);

    expect(file.messages.map(({ place }) => place)).toMatchObject([{ start: { column: 3 }, end: { column: 13 } }]);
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
    expect(await deprecations(schema, { a: "x" })).to.eql([["'a' is deprecated", "/a"]]);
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
