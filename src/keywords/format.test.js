import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, test, beforeAll, afterAll, expect } from "vitest";
import { jsonSchemaConfig, extendDialect } from "../json-schema.js";
import { v1Dialect, v1DialectUri } from "../dialects/v1/index.js";
import { fullFormats } from "../formats/full.js";
import { compile } from "../operations/compile.js";
import { SchemaError } from "../schema/schema-error.js";
import { annotatorFor, validatorFor } from "../operations/validate-compiled.js";

/**
 * @import { Json, ReadonlyJson } from "@hyperjump/browser"
 * @import { SchemaRegistry } from "../registry/schema-registry.d.ts"
 * @import { JsonSchemaConfig, JsonSchemaOptions } from "../json-schema.d.ts"
 * @import { Format } from "../format.d.ts"
 */

describe("format", () => {
  /** @type string */
  let directory;
  let fileCount = 0;

  /** @type (schema: Record<string, Json>) => Promise<string> */
  const schemaFile = async (schema) => {
    const path = join(directory, `${fileCount++}.schema.json`);
    await writeFile(path, JSON.stringify({ $schema: v1DialectUri, ...schema }));
    return pathToFileURL(path).toString();
  };

  /** @type (config?: JsonSchemaOptions & { allowRetrieval?: string[]; registry?: SchemaRegistry }) => JsonSchemaConfig */
  const v1 = ({ allowRetrieval = [pathToFileURL(join(tmpdir(), "/")).href], registry, ...options } = {}) => jsonSchemaConfig({
    dialects: [v1Dialect],
    ...options,
    allowRetrieval,
    registry
  });

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), "json-schema-"));
  });

  afterAll(async () => {
    await rm(directory, { recursive: true });
  });

  test("v1 validates formats by default", async () => {
    const compiled = await compile(v1(), await schemaFile({ format: "date" }));

    expect(validatorFor(compiled)("2026-10-17")).to.equal(true);
    expect(validatorFor(compiled)("not a date")).to.equal(false);
    expect(validatorFor(compiled)(42)).to.equal(true);
  });

  test("the regex format is a pattern with the u flag, unlike pattern", async () => {
    const compiled = await compile(v1(), await schemaFile({ format: "regex" }));

    expect(validatorFor(compiled)("^\\p{L}$")).to.equal(true);
    expect(validatorFor(compiled)("^\\&$")).to.equal(false);
  });

  test("a format that isn't supported is a problem in the schema, at the format", async () => {
    const error = await compile(v1(), await schemaFile({ format: "nope" })).catch((/** @type unknown */ error) => error);

    expect(error).to.be.instanceOf(SchemaError);
    expect(/** @type SchemaError */ (error).messages).toMatchObject([{
      ruleId: "https://json-schema.org/keyword/format",
      message: "The 'nope' format isn't supported in the 'https://json-schema.org/v1' dialect",
      place: { start: { line: 1, column: 50 } }
    }]);
  });

  test("a format that isn't supported is a problem even where it isn't compiled", async () => {
    await expect(compile(v1(), await schemaFile({ $defs: { a: { format: "nope" } } }))).rejects.toThrow(SchemaError);
  });

  test("a format that isn't supported isn't a problem when formats aren't validated", async () => {
    const compiled = await compile(v1({ validateFormats: false }), await schemaFile({ format: "nope" }));

    expect(validatorFor(compiled)("anything")).to.equal(true);
  });

  test("the lite formats don't include the formats that need Unicode data", async () => {
    await expect(compile(v1(), await schemaFile({ format: "idn-hostname" }))).rejects.toThrow("'formats' option");
  });

  test("the full formats", async () => {
    const jsonSchema = v1({ formats: fullFormats });
    const compiled = await compile(jsonSchema, await schemaFile({ format: "idn-hostname" }));

    expect(validatorFor(compiled)("例え.テスト")).to.equal(true);
    expect(validatorFor(compiled)("-invalid-")).to.equal(false);
  });

  test("validateFormats overrides the dialect", async () => {
    const compiled = await compile(v1({ validateFormats: false }), await schemaFile({ format: "date" }));

    expect(validatorFor(compiled)("not a date")).to.equal(true);
  });

  test("any format is allowed if formats aren't validated", async () => {
    const compiled = await compile(v1({ validateFormats: false }), await schemaFile({ format: "nope" }));

    expect(validatorFor(compiled)("foo")).to.equal(true);
  });

  test("format is an annotation", async () => {
    for (const validateFormats of [true, false]) {
      const compiled = await compile(v1({ validateFormats }), await schemaFile({ format: "date" }));

      const { node } = annotatorFor(compiled)("2026-10-17");
      expect(node.data?.annotations?.get("https://json-schema.org/keyword/format")).to.eql(["date"]);
    }
  });

  test("a format added to a dialect", async () => {
    /** @type Format */
    const even = { uri: "https://example.com/format/even", types: ["number"], validate: (value) => /** @type number */ (value) % 2 === 0 };
    const jsonSchema = v1({ dialects: [extendDialect(v1Dialect, { formats: { even } })] });
    const compiled = await compile(jsonSchema, await schemaFile({ format: "even" }));

    expect(validatorFor(compiled)(2)).to.equal(true);
    expect(validatorFor(compiled)(3)).to.equal(false);
  });

  test("a value of a type the format doesn't apply to is valid without calling validate", async () => {
    /** @type ReadonlyJson[] */
    const validated = [];
    /** @type Format */
    const never = {
      uri: "https://example.com/format/never",
      types: ["string", "array"],
      validate: (value) => {
        validated.push(value);
        return false;
      }
    };
    const jsonSchema = v1({ dialects: [extendDialect(v1Dialect, { formats: { never } })] });
    const compiled = await compile(jsonSchema, await schemaFile({ format: "never" }));

    expect(validatorFor(compiled)("foo")).to.equal(false);
    expect(validatorFor(compiled)([1])).to.equal(false);
    expect(validatorFor(compiled)(42)).to.equal(true);
    expect(validatorFor(compiled)({ a: 1 })).to.equal(true);
    expect(validatorFor(compiled)(null)).to.equal(true);
    expect(validated).to.eql(["foo", [1]]);
  });

  test("a format without types applies to every type", async () => {
    const never = { uri: "https://example.com/format/never", validate: () => false };
    const jsonSchema = v1({ dialects: [extendDialect(v1Dialect, { formats: { never } })] });
    const compiled = await compile(jsonSchema, await schemaFile({ format: "never" }));

    for (const value of ["foo", 42, true, null, [], {}]) {
      expect(validatorFor(compiled)(value)).to.equal(false);
    }
  });

  test("a value of a type the format doesn't apply to is annotated", async () => {
    const { node } = annotatorFor(await compile(v1(), await schemaFile({ format: "date" })))(42);
    expect(node.data?.annotations?.get("https://json-schema.org/keyword/format")).to.eql(["date"]);
  });

  describe("checking formats that don't assert", () => {
    /** @type (schema: Record<string, Json>, instance: Json, formats?: boolean) => Promise<{ valid: boolean; invalidFormats: (string[] | undefined)[] }> */
    const annotate = async (schema, instance, formats = true) => {
      const compiled = await compile(v1({ validateFormats: false }), await schemaFile(schema));
      const { node, output } = annotatorFor(compiled, { formats })(instance);
      /** @type (string[] | undefined)[] */
      const invalidFormats = [];
      /** @type (node: any) => void */
      const collect = (node) => {
        invalidFormats.push(node.data?.invalidFormats);
        for (const child of node.children ?? []) {
          collect(child.type === "json-property" ? child.children[1] : child);
        }
      };
      collect(node);
      return { valid: output, invalidFormats };
    };

    test("a value that isn't in its format is valid, and has the format's name", async () => {
      expect(await annotate({ format: "date" }, "not a date")).to.eql({ valid: true, invalidFormats: [["date"]] });
      expect(await annotate({ format: "date" }, "2026-10-17")).to.eql({ valid: true, invalidFormats: [undefined] });
    });

    test("only with the option", async () => {
      expect(await annotate({ format: "date" }, "not a date", false)).to.eql({ valid: true, invalidFormats: [undefined] });
    });

    test("a type the format doesn't apply to isn't checked", async () => {
      expect(await annotate({ format: "date" }, 42)).to.eql({ valid: true, invalidFormats: [undefined] });
    });

    test("a format the config doesn't define isn't checked", async () => {
      expect(await annotate({ format: "nope" }, "anything")).to.eql({ valid: true, invalidFormats: [undefined] });
    });

    test("only from passing schemas", async () => {
      /** @type Record<string, Json> */
      const schema = { anyOf: [{ format: "date", minLength: 100 }, { maxLength: 20 }] };
      expect(await annotate(schema, "not a date")).to.eql({ valid: true, invalidFormats: [undefined] });
    });

    test("each format once, on the value it's about", async () => {
      /** @type Record<string, Json> */
      const schema = { properties: { a: { allOf: [{ format: "date" }, { format: "date" }, { format: "email" }] } } };
      expect(await annotate(schema, { a: "x" })).to.eql({ valid: true, invalidFormats: [undefined, ["date", "email"]] });
    });

    test("a format that asserts fails instead", async () => {
      const compiled = await compile(v1(), await schemaFile({ format: "date" }));
      const { output, node } = annotatorFor(compiled, { formats: true })("not a date");
      expect(output).to.equal(false);
      expect(node.data?.invalidFormats).to.equal(undefined);
    });
  });
});
