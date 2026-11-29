import { describe, test, beforeEach, expect } from "vitest";
import { jsonSchemaConfig } from "../../json-schema.js";
import { SchemaRegistry } from "../../registry/schema-registry.js";
import { draft202012Dialect, draft202012DialectUri } from "../draft-2020-12/index.js";
import { draft201909Dialect, draft201909DialectUri } from "./index.js";
import { compile as compileSchema } from "../../operations/compile.js";
import { validatorFor } from "../../operations/validate-compiled.js";

/**
 * @import { Json } from "@hyperjump/browser"
 * @import { JsonSchemaConfig, JsonSchemaOptions } from "../../json-schema.d.ts"
 * @import { CompiledSchema } from "../../operations/compile.d.ts"
 */

describe("draft-2019-09", () => {
  /** @type (config?: JsonSchemaOptions & { allowRetrieval?: string[]; registry?: SchemaRegistry }) => JsonSchemaConfig */
  const draft201909 = ({ registry, ...options } = {}) => jsonSchemaConfig({
    dialects: [draft201909Dialect],
    ...options,
    allowRetrieval: [],
    registry
  });

  /** @type (jsonSchema: JsonSchemaConfig, schemas: Json[], uri: string) => Promise<CompiledSchema> */
  const compile = (jsonSchema, schemas, uri) => {
    const registry = new SchemaRegistry(schemas.map((schema) => ({ schema })));
    return compileSchema(jsonSchema, uri, { registry });
  };

  /** @type JsonSchemaConfig */
  let jsonSchema;

  beforeEach(() => {
    jsonSchema = draft201909();
  });

  test("it can be used with 2020-12", async () => {
    const jsonSchema = draft201909({ dialects: [draft201909Dialect, draft202012Dialect] });
    const uri = "https://example.com/both";
    const compiled = await compile(jsonSchema, [
      { $schema: draft201909DialectUri, $id: uri, items: [{ type: "string" }], additionalItems: { $ref: "2020-12" } },
      { $schema: draft202012DialectUri, $id: "https://example.com/2020-12", prefixItems: [{ type: "number" }] }
    ], uri);

    // `prefixItems` is only a keyword in the 2020-12 schema
    expect(validatorFor(compiled)(["a", [1]])).to.equal(true);
    expect(validatorFor(compiled)(["a", ["b"]])).to.equal(false);
  });

  test("$anchor allows the names 2019-09 allows", async () => {
    const uri = "https://example.com/anchor";
    const compiled = await compile(jsonSchema, [
      { $schema: draft201909DialectUri, $id: uri, $ref: "#a:b", $defs: { foo: { $anchor: "a:b", type: "string" } } }
    ], uri);

    expect(validatorFor(compiled)("foo")).to.equal(true);
    expect(validatorFor(compiled)(1)).to.equal(false);
  });

  // `unevaluatedItems` reads `contains` from 2020-12 on. The test suite's
  // cases for the two together are only for 2020-12.
  test.each([
    ["without plugins", {}],
    ["with plugins", { plugins: [{}] }]
  ])("contains doesn't evaluate items %s", async (_name, options) => {
    /** @type Json[] */
    const schemas = [
      { $schema: draft201909DialectUri, $id: "https://example.com/contains", contains: { type: "string" }, unevaluatedItems: false },
      { $schema: draft201909DialectUri, $id: "https://example.com/nested", allOf: [{ contains: { const: 1 } }], unevaluatedItems: { type: "string" } }
    ];
    const compiled = await compile(jsonSchema, schemas, "https://example.com/contains");
    const nested = await compile(jsonSchema, schemas, "https://example.com/nested");

    expect(validatorFor(compiled, options)(["a"])).to.equal(false);
    expect(validatorFor(compiled, options)([])).to.equal(false);
    expect(validatorFor(nested, options)([1, "a"])).to.equal(false);
    expect(validatorFor(nested, options)(["a"])).to.equal(false);
  });

  test("contains evaluates items in 2020-12", async () => {
    const jsonSchema = draft201909({ dialects: [draft201909Dialect, draft202012Dialect] });
    const compiled = await compile(jsonSchema, [
      { $schema: draft202012DialectUri, $id: "https://example.com/contains-2020", contains: { type: "string" }, unevaluatedItems: false }
    ], "https://example.com/contains-2020");

    expect(validatorFor(compiled)(["a"])).to.equal(true);
    expect(validatorFor(compiled)(["a", 1])).to.equal(false);
  });

  describe("format", () => {
    const uri = "https://example.com/format";
    const schema = { $schema: draft201909DialectUri, $id: uri, format: "date" };

    test("is an annotation by default", async () => {
      const compiled = await compile(jsonSchema, [schema], uri);

      expect(validatorFor(compiled)("not a date")).to.equal(true);
    });

    test("validates if the config says so", async () => {
      const compiled = await compile(draft201909({ validateFormats: true }), [schema], uri);

      expect(validatorFor(compiled)("2026-10-17")).to.equal(true);
      expect(validatorFor(compiled)("not a date")).to.equal(false);
    });
  });
});
