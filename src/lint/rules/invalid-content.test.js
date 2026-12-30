import { describe, test, expect } from "vitest";
import { jsonSchemaConfig } from "../../json-schema.js";
import { v1Dialect, v1DialectUri } from "../../dialects/v1/index.js";
import { draft06Dialect } from "../../dialects/draft-06/index.js";
import { lint } from "../../operations/lint.js";
import invalidContent from "./invalid-content.js";

/**
 * @import { Json } from "@hyperjump/browser"
 */

const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect, draft06Dialect] });

/**
 * The messages for a value. It's the property of an object, since `lint`
 * takes a string as a URI.
 *
 * @type (schema: Record<string, Json>, value: Json) => Promise<string[]>
 */
const invalid = async (schema, value) => {
  const messages = await lint(jsonSchema, { value }, { schema: { $schema: v1DialectUri, properties: { value: schema } }, plugins: [invalidContent] });
  return messages.map(({ message }) => message);
};

describe("invalid-content", () => {
  test("the message", async () => {
    const results = await lint(jsonSchema, { data: "not base64!" }, {
      schema: { $schema: v1DialectUri, properties: { data: { contentEncoding: "base64" } } },
      plugins: [invalidContent]
    });

    expect(results).toMatchObject([{
      source: "json-schema-lint",
      ruleId: "invalid-content",
      severity: "warn",
      message: "'contentEncoding' says this is base64, but it isn't",
      valueLocation: expect.stringMatching(/#\/data$/),
      helpUrl: "https://hyperjump.io/json-schema/linting/rules/invalid-content/"
    }]);
  });

  test.each([
    ["base64", "aGk=", "aGk"],
    ["base64", "", "a=b="],
    ["base32", "NBUQ====", "NBUQ"],
    ["base32", "NBUQ====", "nbuq===="],
    ["base16", "6869", "686"],
    ["base16", "6a6B", "6g"],
    ["7bit", "plain", "café"]
  ])("%s: '%s' is valid, and '%s' isn't", async (encoding, valid, invalidText) => {
    expect(await invalid({ contentEncoding: encoding }, valid)).to.eql([]);
    expect(await invalid({ contentEncoding: encoding }, invalidText)).to.eql([`'contentEncoding' says this is ${encoding}, but it isn't`]);
  });

  test("an encoding's name isn't case sensitive", async () => {
    expect(await invalid({ contentEncoding: "BASE64" }, "aGk")).to.eql(["'contentEncoding' says this is BASE64, but it isn't"]);
  });

  test("encodings it doesn't know aren't checked", async () => {
    expect(await invalid({ contentEncoding: "quoted-printable" }, "=ZZ")).to.eql([]);
    expect(await invalid({ contentEncoding: "x-custom" }, "anything")).to.eql([]);
  });

  // `decoders` inherits these names from `Object.prototype`
  test.each(["constructor", "__proto__"])("an encoding named %s isn't checked", async (encoding) => {
    const schema = { contentEncoding: encoding, contentMediaType: "application/json" };
    expect(await invalid(schema, `{ "a": 1 }`)).to.eql([]);
  });

  test("JSON content", async () => {
    expect(await invalid({ contentMediaType: "application/json" }, `{ "a": 1 }`)).to.eql([]);
    expect(await invalid({ contentMediaType: "application/json" }, `{ "a": `)).to.eql(["'contentMediaType' says this is application/json, but it isn't valid JSON"]);
    expect(await invalid({ contentMediaType: "application/geo+json; charset=utf-8" }, "nope")).to.eql(["'contentMediaType' says this is application/geo+json; charset=utf-8, but it isn't valid JSON"]);
  });

  test("encoded JSON content is decoded first", async () => {
    const schema = { contentEncoding: "base64", contentMediaType: "application/json" };
    expect(await invalid(schema, btoa(`{ "a": 1 }`))).to.eql([]);
    expect(await invalid(schema, btoa("nope"))).to.eql(["'contentMediaType' says this is application/json, but it isn't valid JSON"]);
    // Not UTF-8
    expect(await invalid(schema, "/w==")).to.eql(["'contentMediaType' says this is application/json, but it isn't valid JSON"]);
  });

  test("other media types aren't checked", async () => {
    expect(await invalid({ contentMediaType: "text/csv" }, `{ "a": `)).to.eql([]);
    expect(await invalid({ contentMediaType: "application/jsonl" }, "a")).to.eql([]);
  });

  test("a media type isn't checked when the encoding isn't known", async () => {
    expect(await invalid({ contentEncoding: "quoted-printable", contentMediaType: "application/json" }, "nope")).to.eql([]);
  });

  test("strings anywhere in the instance", async () => {
    /** @type Record<string, Json> */
    const schema = { items: { properties: { a: { contentEncoding: "base64" } } } };
    expect(await invalid(schema, [{ a: "aGk=" }, { a: "!" }])).to.eql(["'contentEncoding' says this is base64, but it isn't"]);
  });

  test("a schema the value doesn't pass doesn't count", async () => {
    /** @type Record<string, Json> */
    const schema = { anyOf: [{ minLength: 10, contentEncoding: "base64" }, { maxLength: 3 }] };
    expect(await invalid(schema, "!")).to.eql([]);
  });

  test("not in draft-06, which has no content keywords", async () => {
    const results = await lint(jsonSchema, { value: "!" }, { schema: { $schema: "http://json-schema.org/draft-06/schema#", properties: { value: { contentEncoding: "base64" } } }, plugins: [invalidContent] });
    expect(results).to.eql([]);
  });
});
