import { describe, test, expect } from "vitest";
import { jsonSchemaConfig } from "../../json-schema.js";
import { v1Dialect, v1DialectUri } from "../../dialects/v1/index.js";
import { lint } from "../../operations/lint.js";
import unknownProperty from "./unknown-property.js";

/**
 * @import { Json } from "@hyperjump/browser"
 */

const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect] });

/** @type (schema: Record<string, Json>, instance: Json) => Promise<string[]> */
const unknown = async (schema, instance) => {
  const messages = await lint(jsonSchema, instance, { schema: { $schema: v1DialectUri, ...schema }, plugins: [unknownProperty] });
  return messages.map(({ location }) => /** @type string */ (location).replace(/^.*#/, ""));
};

describe("unknown-property", () => {
  test("a property the schema doesn't describe", async () => {
    expect(await unknown({ properties: { name: true } }, { name: "a", nmae: "a" })).to.eql(["/nmae"]);
  });

  test("the message", async () => {
    const [message] = await lint(jsonSchema, { nmae: "a" }, { schema: { $schema: v1DialectUri, properties: { name: true } }, plugins: [unknownProperty] });

    expect(message).toMatchObject({
      source: "json-schema-lint",
      ruleId: "unknown-property",
      severity: "warn",
      message: "The schema doesn't describe 'nmae'",
      url: "https://hyperjump.io/json-schema/linting/rules/unknown-property/"
    });
  });

  test("patternProperties and additionalProperties describe properties", async () => {
    expect(await unknown({ properties: { a: true }, patternProperties: { "^b": true } }, { a: 1, b: 2, c: 3 })).to.eql(["/c"]);
    expect(await unknown({ properties: { a: true }, additionalProperties: true }, { a: 1, c: 3 })).to.eql([]);
    expect(await unknown({ additionalProperties: { type: "number" } }, { a: 1 })).to.eql([]);
  });

  test("what any passing schema describes", async () => {
    /** @type Record<string, Json> */
    const schema = {
      allOf: [
        { properties: { a: { properties: { x: true } } } },
        { properties: { a: { properties: { y: true } } } }
      ]
    };

    expect(await unknown(schema, { a: { x: 1, y: 2, z: 3 } })).to.eql(["/a/z"]);
  });

  test("not what a failing schema describes", async () => {
    /** @type Record<string, Json> */
    const schema = { oneOf: [{ properties: { x: true }, required: ["z"] }, { properties: { y: true } }] };

    expect(await unknown(schema, { x: 1, y: 2 })).to.eql(["/x"]);
  });

  test("an object nothing describes the properties of", async () => {
    expect(await unknown({ properties: { metadata: { type: "object" } } }, { metadata: { a: 1 } })).to.eql(["/metadata/a"]);
  });

  test("in arrays", async () => {
    expect(await unknown({ items: { properties: { a: true } } }, [{ a: 1 }, { b: 2 }])).to.eql(["/1/b"]);
  });

  test("not the root's $schema", async () => {
    expect(await unknown({ properties: { a: true } }, { $schema: "https://example.com/person", a: 1 })).to.eql([]);
    expect(await unknown({ properties: { a: { type: "object" } } }, { a: { $schema: "x" } })).to.eql(["/a/$schema"]);
  });

  test("not an invalid instance, which gets its errors", async () => {
    const messages = await lint(jsonSchema, { a: 1, b: 2 }, { schema: { $schema: v1DialectUri, properties: { a: { type: "string" } } }, plugins: [unknownProperty] });

    expect(messages.map(({ ruleId }) => ruleId)).to.eql(["https://json-schema.org/keyword/type"]);
  });
});
