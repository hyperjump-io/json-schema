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
      message: "The value isn't valid base64",
      valueLocation: expect.stringMatching(/#\/data$/),
      helpUrl: "https://hyperjump.io/json-schema/linting/rules/invalid-content/"
    }]);
  });

  test.each([
    ["base64", "aGk=", "aGk"],
    ["base64", "", "a=b="],
    ["base32", "NBUQ====", "NBUQ"],
    ["base32", "NBUQ====", "nbuq===="],
    ["base32", "NBUWO===", "NBU====="],
    ["base32hex", "D1KG====", "Z1KG===="],
    ["base32hex", "D1KMO===", "WWWWWWWW"],
    ["base64", "aGVs\r\nbG8h\n", "aGVs bG8h"],
    ["base64", "aGkh", "aGkh===="],
    ["base64", "a+/=", "a-_="],
    ["base64url", "a-_=", "a+/="],
    ["base64url", "a-_", "a"],
    ["base64url", "aGk", "aGk=="],
    ["base16", "6869", "686"],
    ["base16", "6a6B", "6g"],
    ["7bit", "plain", "café"]
  ])("%s: '%s' is valid, and '%s' isn't", async (encoding, valid, invalidText) => {
    expect(await invalid({ contentEncoding: encoding }, valid)).to.eql([]);
    expect(await invalid({ contentEncoding: encoding }, invalidText)).to.eql([`The value isn't valid ${encoding}`]);
  });

  test("an encoding's name isn't case sensitive", async () => {
    expect(await invalid({ contentEncoding: "BASE64" }, "aGk")).to.eql(["The value isn't valid BASE64"]);
  });

  test("encodings it doesn't know aren't checked", async () => {
    expect(await invalid({ contentEncoding: "quoted-printable" }, "=ZZ")).to.eql([]);
    expect(await invalid({ contentEncoding: "x-custom" }, "anything")).to.eql([]);
    expect(await invalid({ contentEncoding: "constructor" }, "anything")).to.eql([]);
  });

  test("JSON content", async () => {
    expect(await invalid({ contentMediaType: "application/json" }, `{ "a": 1 }`)).to.eql([]);
    expect(await invalid({ contentMediaType: "application/json" }, `{ "a": `)).to.eql(["The value isn't valid JSON"]);
    expect(await invalid({ contentMediaType: "application/geo+json; charset=utf-8" }, "nope")).to.eql(["The value isn't valid JSON"]);
  });

  test("encoded JSON content is decoded first", async () => {
    const schema = { contentEncoding: "base64", contentMediaType: "application/json" };
    expect(await invalid(schema, btoa(`{ "a": 1 }`))).to.eql([]);
    expect(await invalid(schema, btoa("nope"))).to.eql(["The decoded value isn't valid JSON"]);
    // Not UTF-8
    expect(await invalid(schema, "/w==")).to.eql(["The decoded value isn't valid JSON"]);
  });

  test.each([
    ["base64", "WzFd", "bm9wZQ=="],
    ["base64url", "WzFd", "bm9wZQ"],
    ["base32", "LMYV2===", "NZXXAZI="],
    ["base32hex", "BCOLQ===", "DPNN0P8="],
    ["base16", "5B315D", "6E6F7065"]
  ])("%s is decoded", async (encoding, json, nope) => {
    const schema = { contentEncoding: encoding, contentMediaType: "application/json" };
    expect(await invalid(schema, json)).to.eql([]);
    expect(await invalid(schema, nope)).to.eql(["The decoded value isn't valid JSON"]);
  });

  test.each([["base64", "AAAA"], ["base64url", "AAAA"], ["base32", "AAAAAAAA"], ["base32hex", "AAAAAAAA"], ["base16", "AA"]])("a large string in %s", async (encoding, group) => {
    const text = group.repeat(8_000_000 / group.length);
    expect(await invalid({ contentEncoding: encoding }, text)).to.eql([]);
    expect(await invalid({ contentEncoding: encoding }, `${text}!`)).to.eql([`The value isn't valid ${encoding}`]);
  });

  describe("JSON Web Tokens", () => {
    const schema = { contentMediaType: "application/jwt" };
    const header = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9";
    const payload = "eyJzdWIiOiIxMjMifQ";

    test.each([
      ["signed", `${header}.${payload}.c2ln`],
      ["unsecured", `${header}.${payload}.`],
      ["encrypted", `${header}..aXY.dGV4dA.dGFn`]
    ])("%s", async (_name, token) => {
      expect(await invalid(schema, token)).to.eql([]);
    });

    test.each([
      ["with a part missing", `${header}.${payload}`],
      ["with a prefix", `Bearer ${header}.${payload}.c2ln`],
      ["with padding", `${header}.${payload}==.c2ln`],
      ["with a header that isn't JSON", `bm9wZQ.${payload}.c2ln`],
      ["with a header that isn't an object", `WzFd.${payload}.c2ln`],
      ["with a header that isn't UTF-8", `_w.${payload}.c2ln`],
      ["with an empty header", `.${payload}.c2ln`],
      ["that's empty", ""]
    ])("one %s", async (_name, token) => {
      expect(await invalid(schema, token)).to.eql(["The value isn't a valid JSON Web Token"]);
    });

    test("a media type with the suffix", async () => {
      expect(await invalid({ contentMediaType: "application/at+jwt" }, "nope")).to.eql(["The value isn't a valid JSON Web Token"]);
    });

    test("an encoded one", async () => {
      const encoded = { ...schema, contentEncoding: "base64" };
      expect(await invalid(encoded, btoa(`${header}.${payload}.c2ln`))).to.eql([]);
      expect(await invalid(encoded, btoa("nope"))).to.eql(["The decoded value isn't a valid JSON Web Token"]);
    });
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
    expect(await invalid(schema, [{ a: "aGk=" }, { a: "!" }])).to.eql(["The value isn't valid base64"]);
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
