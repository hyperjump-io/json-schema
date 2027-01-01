import { describe, test, expect } from "vitest";
import { unified } from "unified";
import { VFile } from "vfile";
import { rejsonParse } from "@hyperjump/browser";
import { jsonSchemaConfig } from "../../json-schema.js";
import { v1Dialect, v1DialectUri } from "../../dialects/v1/index.js";
import { draft202012Dialect } from "../../dialects/draft-2020-12/index.js";
import { lint } from "../../operations/lint.js";
import { compile } from "../../operations/compile.js";
import { jsonSchemaValidate } from "../../validate/validate.js";
import invalidFormat from "./invalid-format.js";

/**
 * @import { Json } from "@hyperjump/browser"
 */

const draft202012 = "https://json-schema.org/draft/2020-12/schema";
const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect, draft202012Dialect] });

/**
 * The messages for a value in 2020-12, where formats don't assert. It's the
 * property of an object, since `lint` takes a string as a URI.
 *
 * @type (schema: Record<string, Json>, value: Json) => Promise<string[]>
 */
const invalid = async (schema, value) => {
  const messages = await lint(jsonSchema, { value }, { schema: { $schema: draft202012, properties: { value: schema } }, plugins: [invalidFormat] });
  return messages.map(({ message }) => message);
};

describe("invalid-format", () => {
  test("the message", async () => {
    const results = await lint(jsonSchema, { email: "not an email" }, {
      schema: { $schema: draft202012, properties: { email: { format: "email" } } },
      plugins: [invalidFormat]
    });

    expect(results).toMatchObject([{
      source: "json-schema-lint",
      ruleId: "invalid-format",
      severity: "warn",
      message: "The value isn't a valid email",
      valueLocation: expect.stringMatching(/#\/email$/),
      helpUrl: "https://hyperjump.io/json-schema/linting/rules/invalid-format/"
    }]);
  });

  test("a value in its format", async () => {
    expect(await invalid({ format: "email" }, "a@example.com")).to.eql([]);
  });

  test("a type the format doesn't apply to", async () => {
    expect(await invalid({ format: "email" }, 42)).to.eql([]);
  });

  test("a format the dialect doesn't define", async () => {
    expect(await invalid({ format: "phone" }, "anything")).to.eql([]);
  });

  test("a format that asserts is a validation error instead", async () => {
    const results = await lint(jsonSchema, { email: "not an email" }, {
      schema: { $schema: v1DialectUri, properties: { email: { format: "email" } } },
      plugins: [invalidFormat]
    });
    expect(results.map(({ ruleId }) => ruleId)).to.eql(["https://json-schema.org/keyword/format"]);
  });

  test("values anywhere in the instance", async () => {
    expect(await invalid({ items: { format: "date" } }, ["2026-12-16", "soon"])).to.eql(["The value isn't a valid date"]);
  });

  test("a schema the value doesn't pass doesn't count", async () => {
    /** @type Record<string, Json> */
    const schema = { anyOf: [{ format: "date", minLength: 100 }, { maxLength: 20 }] };
    expect(await invalid(schema, "soon")).to.eql([]);
  });

  test("each format a value isn't in", async () => {
    expect(await invalid({ allOf: [{ format: "date" }, { format: "email" }] }, "soon")).to.eql([
      "The value isn't a valid date or email"
    ]);
  });

  describe("a value that isn't in a format, but is in an alternative", () => {
    const ip = { anyOf: [{ format: "ipv4" }, { format: "ipv6" }] };

    /** @type [string, Record<string, Json>, Json, string[]][] */
    const cases = [
      ["another format", ip, "192.0.2.1", []],
      ["none of the formats", ip, "nope", ["The value isn't a valid ipv4 or ipv6"]],
      ["something without a format", { anyOf: [{ format: "email" }, { const: "" }] }, "", []],
      ["an alternative for another type", { oneOf: [{ type: "string", format: "date" }, { type: "null" }] }, "soon", ["The value isn't a valid date"]],
      ["a property's formats in object alternatives", { anyOf: [{ properties: { a: { format: "date" } } }, { properties: { a: { format: "email" } } }] }, { a: "a@example.com" }, []],
      ["an if", { if: { format: "email" }, then: { minLength: 2 } }, "nope", []],
      ["a then", { if: { type: "string" }, then: { format: "email" } }, "nope", ["The value isn't a valid email"]],
      ["contains", { contains: { format: "date" } }, ["2026-12-31", "soon"], []],
      ["one of them and allOf", { allOf: [ip, { format: "email" }] }, "192.0.2.1", ["The value isn't a valid email"]]
    ];

    for (const [name, schema, instance, expected] of cases) {
      test(name, async () => {
        expect(await invalid(schema, instance)).to.eql(expected);
      });
    }
  });

  test("a property name", async () => {
    const results = await lint(jsonSchema, { "nope": 1, "a@example.com": 2 }, {
      schema: { $schema: draft202012, propertyNames: { format: "email" } },
      plugins: [invalidFormat]
    });
    expect(results).toMatchObject([{
      message: "The property name isn't a valid email",
      valueLocation: expect.stringMatching(/#\/nope$/)
    }]);
  });

  test("a format without a definition", async () => {
    expect(await invalid({ allOf: [{ format: "idn-hostname" }, { format: "email" }] }, "-a-")).to.eql(["The value isn't a valid email"]);
  });

  test("in a pipeline, with jsonSchemaValidate's formats option", async () => {
    const compiled = await compile(jsonSchema, { $schema: draft202012, properties: { when: { format: "date" } } });
    const file = new VFile(`{ "when": "soon" }`);
    const processor = unified()
      .use(rejsonParse, { url: "https://example.com/instance.json" })
      .use(jsonSchemaValidate, { compiled, formats: true })
      .use(invalidFormat);
    await processor.run(processor.parse(file), file);

    expect(file.messages.map(({ reason, place }) => [reason, place])).toMatchObject([
      ["The value isn't a valid date", { start: { column: 11 }, end: { column: 17 } }]
    ]);
  });
});
