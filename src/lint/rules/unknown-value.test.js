import { describe, test, expect } from "vitest";
import { jsonSchemaConfig } from "../../json-schema.js";
import { v1Dialect, v1DialectUri } from "../../dialects/v1/index.js";
import { lint } from "../../operations/lint.js";
import unknownValue from "./unknown-value.js";

/**
 * @import { Json } from "@hyperjump/browser"
 */

const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect] });

/** @type (schema: Record<string, Json>, instance: Json) => Promise<string[]> */
const unknown = async (schema, instance) => {
  const messages = await lint(jsonSchema, instance, { schema: { $schema: v1DialectUri, ...schema }, plugins: [unknownValue] });
  return messages.map(({ valueLocation }) => /** @type string */ (valueLocation).replace(/^.*#/, ""));
};

/** @type (schema: Record<string, Json>, instance: Json) => Promise<string[]> */
const reasons = async (schema, instance) => {
  const messages = await lint(jsonSchema, instance, { schema: { $schema: v1DialectUri, ...schema }, plugins: [unknownValue] });
  return messages.map(({ message }) => message);
};

describe("unknown-value", () => {
  test("a property the schema doesn't describe", async () => {
    expect(await unknown({ properties: { name: true } }, { name: "a", nmae: "a" })).to.eql(["/nmae"]);
  });

  test("the message", async () => {
    const [message] = await lint(jsonSchema, { nmae: "a" }, { schema: { $schema: v1DialectUri, properties: { name: true } }, plugins: [unknownValue] });

    expect(message).toMatchObject({
      source: "json-schema-lint",
      ruleId: "unknown-value",
      severity: "warn",
      message: "The schema doesn't describe 'nmae'. Did you mean 'name'?",
      helpUrl: "https://hyperjump.io/json-schema/linting/rules/unknown-value/"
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
    expect(await unknown({ properties: { metadata: { type: "object" } } }, { metadata: { a: 1 } })).to.eql(["/metadata"]);
  });

  test("in arrays", async () => {
    expect(await unknown({ items: { properties: { a: true } } }, [{ a: 1 }, { b: 2 }])).to.eql(["/1/b"]);
  });

  test("an item the schema doesn't describe", async () => {
    expect(await unknown({ prefixItems: [true, true] }, [1, 2, 3, 4])).to.eql(["/2", "/3"]);
  });

  test("an item's message, at the item", async () => {
    const [message] = await lint(jsonSchema, [1, 2], { schema: { $schema: v1DialectUri, prefixItems: [true] }, plugins: [unknownValue] });

    expect(message).toMatchObject({ ruleId: "unknown-value", message: "The schema doesn't describe item 1" });
  });

  test("items and contains describe items", async () => {
    expect(await unknown({ items: { type: "number" } }, [1, 2])).to.eql([]);
    expect(await unknown({ prefixItems: [true], items: true }, [1, 2])).to.eql([]);
    expect(await unknown({ contains: { type: "number" } }, ["a", 1, "b"])).to.eql(["/0", "/2"]);
  });

  test("an array nothing describes the items of", async () => {
    expect(await unknown({ properties: { tags: { type: "array" } } }, { tags: ["a", "b"] })).to.eql(["/tags"]);
  });

  test("only the value nothing describes, not what's in it", async () => {
    expect(await unknown({ prefixItems: [true] }, [1, { a: 1 }])).to.eql(["/1"]);
    expect(await unknown({ properties: { a: true } }, { a: 1, b: { c: 1 } })).to.eql(["/b"]);
  });

  test("not the root's $schema", async () => {
    expect(await unknown({ properties: { a: true } }, { $schema: "https://example.com/person", a: 1 })).to.eql([]);
    expect(await unknown({ properties: { a: { properties: { b: true } } } }, { a: { $schema: "x" } })).to.eql(["/a/$schema"]);
  });

  test("an object or array nothing describes is reported once", async () => {
    expect(await reasons({ properties: { metadata: { type: "object" }, tags: { type: "array" } } }, { metadata: { a: 1, b: 2 }, tags: [1, 2] })).to.eql([
      "The schema doesn't describe this object's properties",
      "The schema doesn't describe this array's items"
    ]);
    expect(await reasons({ type: "object" }, { $schema: "https://example.com/person" })).to.eql([]);
  });

  test.each([
    ["true", true],
    ["annotations", { description: "Anything" }],
    ["a $ref to annotations", { $ref: "#/$defs/anything" }],
    ["allOf annotations", { allOf: [{ title: "Anything" }, true] }]
  ])("not what's in a value that can be anything: %s", async (_name, anything) => {
    const schema = { properties: { a: anything }, items: anything, $defs: { anything: { description: "Anything" } } };
    expect(await unknown(schema, { a: { b: { c: [1] } } })).to.eql([]);
    expect(await unknown(schema, [{ b: 1 }, [1]])).to.eql([]);
  });

  test("not what's in a value the schema spells out", async () => {
    expect(await unknown({ properties: { a: { const: { b: { c: 1 } } } } }, { a: { b: { c: 1 } } })).to.eql([]);
    expect(await unknown({ properties: { a: { enum: [{ b: 1 }, [1, 2]] } } }, { a: [1, 2] })).to.eql([]);
  });

  describe("did you mean", () => {
    /** @type [string, Record<string, Json>, Json, string[]][] */
    const cases = [
      ["a name from any passing schema", { allOf: [{ properties: { first: true } }, { $ref: "#/$defs/a" }], $defs: { a: { properties: { last: true } } } }, { first: 1, lsat: 2 }, ["The schema doesn't describe 'lsat'. Did you mean 'last'?"]],
      ["not a name from a failing schema", { anyOf: [{ properties: { name: true }, required: ["id"] }, { properties: { email: true } }] }, { nmae: 1 }, ["The schema doesn't describe 'nmae'"]],
      ["not a name the object has", { properties: { name: true } }, { name: 1, nmae: 2 }, ["The schema doesn't describe 'nmae'"]],
      ["not for a short name", { properties: { x: true, id: true } }, { y: 1, is: 2 }, ["The schema doesn't describe 'y'", "The schema doesn't describe 'is'"]],
      ["not for a name that isn't close", { properties: { name: true } }, { email: 1 }, ["The schema doesn't describe 'email'"]]
    ];

    for (const [name, schema, instance, expected] of cases) {
      test(name, async () => {
        expect(await reasons(schema, instance)).to.eql(expected);
      });
    }
  });

  test("not an invalid instance, which gets its errors", async () => {
    const messages = await lint(jsonSchema, { a: 1, b: 2 }, { schema: { $schema: v1DialectUri, properties: { a: { type: "string" } } }, plugins: [unknownValue] });

    expect(messages.map(({ ruleId }) => ruleId)).to.eql(["https://json-schema.org/keyword/type"]);
  });
});
