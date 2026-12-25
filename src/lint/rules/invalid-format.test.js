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
      message: "'format' says this is email, but it isn't",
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
    expect(await invalid({ items: { format: "date" } }, ["2026-12-16", "soon"])).to.eql(["'format' says this is date, but it isn't"]);
  });

  test("a schema the value doesn't pass doesn't count", async () => {
    /** @type Record<string, Json> */
    const schema = { anyOf: [{ format: "date", minLength: 100 }, { maxLength: 20 }] };
    expect(await invalid(schema, "soon")).to.eql([]);
  });

  test("each format a value isn't in", async () => {
    expect(await invalid({ allOf: [{ format: "date" }, { format: "email" }] }, "soon")).to.eql([
      "'format' says this is date, but it isn't",
      "'format' says this is email, but it isn't"
    ]);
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
      ["'format' says this is date, but it isn't", { start: { column: 11 }, end: { column: 17 } }]
    ]);
  });
});
