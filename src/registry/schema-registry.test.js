import { Hyperjump } from "@hyperjump/browser";
import { describe, test, beforeEach, expect } from "vitest";
import { jsonSchemaConfig } from "../json-schema.js";
import { SchemaRegistry } from "./schema-registry.js";
import { v1Dialect, v1DialectUri } from "../dialects/v1/index.js";
import { draft04Dialect } from "../dialects/draft-04/index.js";
import { draft07Dialect } from "../dialects/draft-07/index.js";
import vocabularyKeyword from "../keywords/vocabulary.js";
import idKeyword from "../keywords/id.js";
import typeKeyword from "../keywords/type.js";
import { compile as compileSchema } from "../operations/compile.js";
import { validatorFor } from "../operations/validate-compiled.js";
import { browse } from "../session.js";

/**
 * @import { Json } from "@hyperjump/browser"
 * @import { JsonSchemaConfig, JsonSchemaOptions } from "../json-schema.d.ts"
 * @import { DialectConfig } from "../dialect.d.ts"
 * @import { JsonSchemaDocumentNode } from "../schema/schema-ast.d.ts"
 * @import { CompiledSchema } from "../operations/compile.d.ts"
 */

describe("SchemaRegistry", () => {
  /** @type JsonSchemaConfig */
  let jsonSchema;

  beforeEach(() => {
    jsonSchema = offline();
  });

  /** @type (registry: SchemaRegistry, uri: string) => Promise<CompiledSchema> */
  const compile = (registry, uri) => compileSchema(jsonSchema, uri, { registry });

  /** @type (...schemas: (Json | string)[]) => SchemaRegistry */
  const registryOf = (...schemas) => new SchemaRegistry(schemas.map((schema) => ({ schema })));

  describe("identification", () => {
    test("a schema is identified by its $id", async () => {
      const registry = registryOf(v1({ $id: "https://example.com/a", type: "string" }));

      const compiled = await compile(registry, "https://example.com/a");
      expect(validatorFor(compiled)("foo")).to.equal(true);
      expect(validatorFor(compiled)(42)).to.equal(false);
    });

    test("a schema without an $id is identified by its retrieval URI", async () => {
      const registry = new SchemaRegistry().with(v1({ type: "string" }), { retrievalUri: "https://example.com/a" });

      expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
    });

    test("a schema is found by an identifier equivalent to its $id", async () => {
      const registry = registryOf(v1({ $id: "HTTPS://Example.com/a/./%7Eb", type: "string" }));

      expect(validatorFor(await compile(registry, "https://example.com/a/~b"))(42)).to.equal(false);
    });

    // A request's URL has a non-ASCII host in its ASCII form, and the
    // registry's identifiers are IRIs, so both forms are one identifier
    test.each([
      ["a non-ASCII host, by its ASCII form", "https://exämple.com/a", "https://xn--exmple-cua.com/a"],
      ["an ASCII form, by the non-ASCII host", "https://xn--exmple-cua.com/a", "https://exämple.com/a"]
    ])("a schema whose $id has %s is found", async (_name, id, uri) => {
      const registry = registryOf(v1({ $id: id, type: "string" }));

      expect(validatorFor(await compile(registry, uri))(42)).to.equal(false);
    });

    test("a reference finds a schema whose $id has a non-ASCII host by its ASCII form", async () => {
      const registry = registryOf(
        v1({ $id: "https://exämple.com/b", type: "string" }),
        v1({ $id: "https://example.com/a", $ref: "https://xn--exmple-cua.com/b" })
      );

      expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
    });

    // A schema's references are resolved as IRIs (RFC 3987), which resolves
    // an empty reference against a URN. The URL Standard doesn't.
    test("an empty $ref in a schema identified by a URN refers to the schema", async () => {
      const registry = registryOf(v1({ $id: "urn:example:a", type: "object", properties: { a: { $ref: "" } } }));
      const validate = validatorFor(await compile(registry, "urn:example:a"));

      expect(validate({ a: {} })).to.equal(true);
      expect(validate({ a: 1 })).to.equal(false);
    });

    test("a reference finds a schema by an equivalent identifier", async () => {
      const registry = registryOf(
        v1({ $id: "https://example.com/~b", type: "string" }),
        v1({ $id: "https://example.com/a", $ref: "HTTPS://Example.com/x/../%7Eb" })
      );

      expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
    });

    test("a reference finds an embedded schema by an equivalent identifier", async () => {
      const registry = registryOf(v1({
        $id: "https://example.com/a",
        $ref: "HTTPS://Example.com/%7Eb",
        $defs: { b: { $id: "https://example.com/~b", type: "string" } }
      }));

      expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
    });

    test("a relative $id is resolved against the retrieval URI", async () => {
      const registry = new SchemaRegistry().with(v1({ $id: "b", type: "string" }), { retrievalUri: "https://example.com/a" });

      expect(validatorFor(await compile(registry, "https://example.com/b"))(42)).to.equal(false);
    });

    test("a schema with an $id is also found by its retrieval URI", async () => {
      const registry = new SchemaRegistry().with(v1({ $id: "https://example.com/b", type: "string" }), { retrievalUri: "https://example.com/a" });

      const { node } = /** @type {{ node: { location: string } }} */ (await browse(new Hyperjump({ ...jsonSchema, registry }), "https://example.com/a"));
      expect(node.location).to.equal("https://example.com/b#");
      expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
    });

    test("a retrieval URI that's another schema's $id is an error when it's looked up", async () => {
      const registry = registryOf(v1({ $id: "https://example.com/a" }))
        .with(v1({ $id: "https://example.com/b" }), { retrievalUri: "https://example.com/a" });

      await expect(compile(registry, "https://example.com/a")).rejects.toThrow("More than one schema");
      await expect(compile(registry, "https://example.com/b")).resolves.toBeDefined();
    });

    test("JSON text", async () => {
      const registry = registryOf(`{ "$schema": "${v1DialectUri}", "$id": "https://example.com/a", "type": "string" }`);

      expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
    });

    test("the dialect option is for a schema without $schema", async () => {
      const registry = new SchemaRegistry().with({ $id: "https://example.com/a", type: "string" }, { dialectUri: v1DialectUri });

      expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
    });

    test("a schema without an $id or a retrieval URI can't be found, so a miss isn't about it", async () => {
      const registry = registryOf(v1({ type: "string" }));

      await expect(compile(registry, "https://example.com/a")).rejects.toMatchObject({ cause: { code: "ERR_RETRIEVAL_NOT_ALLOWED" } });
    });

    describe("a root $ref ignores the $id next to it", () => {
      beforeEach(() => {
        jsonSchema = offline({ dialects: [draft04Dialect, draft07Dialect] });
      });

      const ignored = "is ignored, because in draft-04 through draft-07, everything next to '$ref' is. Wrap the '$ref' in an 'allOf'.";

      test("draft-07's $id", async () => {
        const registry = registryOf({ $schema: "http://json-schema.org/draft-07/schema#", $id: "https://example.com/a", $ref: "#/definitions/a", definitions: { a: true } });

        await expect(compile(registry, "https://example.com/a")).rejects.toThrow(`A schema in a registry needs an '$id' or a retrieval URI. Its '$id' ${ignored}`);
      });

      test("draft-04's id", async () => {
        const registry = registryOf({ $schema: "http://json-schema.org/draft-04/schema#", id: "https://example.com/a", $ref: "#/definitions/a", definitions: { a: {} } });

        await expect(compile(registry, "https://example.com/a")).rejects.toThrow(`Its 'id' ${ignored}`);
      });

      test.each(["a", "https://example.com/a b", "#/a"])("an $id that can't identify the schema, %s", async ($id) => {
        const $schema = "http://json-schema.org/draft-07/schema#";
        const definitions = { a: true };

        for (const schema of [{ $schema, $id, $ref: "#/x", definitions }, { $schema, $ref: "#/x", $id, definitions }]) {
          const registry = new SchemaRegistry([{ schema, retrievalUri: "https://example.com/b" }]);
          await expect(compile(registry, "https://example.com/b")).rejects.toMatchObject({ cause: { code: expect.stringMatching(/^ERR_POINTER_/) } });
        }
      });
    });

    test("a miss for another URI keeps its own error, even if a schema can't be identified", async () => {
      const registry = registryOf(v1({ $id: "file:///a.schema.json" }));

      await expect(compile(registry, "https://example.com/c")).rejects.toMatchObject({ cause: { code: "ERR_RETRIEVAL_NOT_ALLOWED" } });
    });

    // A schema in a file is retrieved from the file
    test("a schema can't be identified as a file", async () => {
      const registry = new SchemaRegistry([{ schema: `{ "$schema": "${v1DialectUri}", "$id": "file:///a.schema.json" }`, origin: "/work/a.schema.json" }]);

      await expect(compile(registry, "file:///a.schema.json")).rejects.toMatchObject({
        name: "SchemaError",
        messages: [{
          ruleId: "file-uri-not-allowed",
          message: expect.stringContaining("can't be identified by a file"),
          place: { start: { line: 1, column: 51 } },
          origin: "/work/a.schema.json"
        }]
      });
    });

    // The parser recovers the $id, so the miss isn't retrieved instead
    test.each([
      ["a trailing comma", `{ "$schema": "${v1DialectUri}", "$id": "https://example.com/a", }`, "trailing-comma"],
      ["a missing brace", `{ "$schema": "${v1DialectUri}", "$id": "https://example.com/a"`, "brace-not-closed"],
      ["a missing value", `{ "$schema": "${v1DialectUri}", "$id": "https://example.com/a", "type": }`, "value-expected"]
    ])("a syntax error is reported when the schema is looked up by its $id: %s", async (_name, schema, ruleId) => {
      const registry = new SchemaRegistry([{ schema, origin: "/work/a.schema.json" }]);

      await expect(compile(registry, "https://example.com/a")).rejects.toMatchObject({
        name: "SchemaError",
        messages: [{ ruleId, documentUri: "https://example.com/a", place: { start: { line: 1 } }, origin: "/work/a.schema.json" }]
      });
    });

    test("a schema that isn't JSON at all doesn't have an $id to find, so a miss isn't about it", async () => {
      const registry = new SchemaRegistry().with("nope");

      await expect(compile(registry, "https://example.com/a")).rejects.toMatchObject({ cause: { code: "ERR_RETRIEVAL_NOT_ALLOWED" } });
    });

    test("a schema can't have a file retrieval URI", () => {
      expect(() => new SchemaRegistry().with(v1({ type: "string" }), { retrievalUri: "file:///not/on/disk.schema.json" })).to.throw("can't have a 'file:' retrieval URI");
      expect(() => new SchemaRegistry([{ schema: v1({ type: "string" }), retrievalUri: "file:///not/on/disk.schema.json" }])).to.throw("can't have a 'file:' retrieval URI");
    });

    test("a schema that can't be identified throws when it's found by its retrieval URI", async () => {
      const registry = new SchemaRegistry().with(v1({ $id: "file:///a.schema.json" }), { retrievalUri: "https://example.com/a" });

      await expect(compile(registry, "https://example.com/a")).rejects.toMatchObject({
        messages: [{ ruleId: "file-uri-not-allowed", documentUri: "https://example.com/a" }]
      });
    });

    test("an embedded resource isn't identified", async () => {
      const registry = registryOf(v1({ $id: "https://example.com/a", $defs: { b: { $id: "https://example.com/b" } } }));

      await expect(compile(registry, "https://example.com/b")).rejects.toMatchObject({ cause: { code: "ERR_RETRIEVAL_NOT_ALLOWED" } });
    });

    test("references between schemas in registries", async () => {
      const registry = registryOf(
        v1({ $id: "https://example.com/a", $ref: "b" }),
        v1({ $id: "https://example.com/b", type: "string" })
      );

      expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
    });
  });

  describe("adding and removing", () => {
    test("a retrieval URI can only be added once", () => {
      const registry = new SchemaRegistry().with(v1({}), { retrievalUri: "https://example.com/a" });

      expect(() => registry.with(v1({}), { retrievalUri: "https://example.com/a" })).to.throw("without");
      expect(() => new SchemaRegistry([
        { schema: v1({}), retrievalUri: "https://example.com/a" },
        { schema: v1({}), retrievalUri: "https://example.com/a" }
      ])).to.throw("More than one schema");
    });

    test("a registry never changes", async () => {
      const empty = new SchemaRegistry();
      const added = empty.with(v1({}), { retrievalUri: "https://example.com/a" });
      const removed = added.without("https://example.com/a");

      await expect(compile(empty, "https://example.com/a")).rejects.toMatchObject({ cause: { code: "ERR_RETRIEVAL_NOT_ALLOWED" } });
      await expect(compile(added, "https://example.com/a")).resolves.toBeDefined();
      await expect(compile(removed, "https://example.com/a")).rejects.toMatchObject({ cause: { code: "ERR_RETRIEVAL_NOT_ALLOWED" } });
    });

    test("changing a schema after it's added doesn't change the registry", async () => {
      const schema = { $schema: v1DialectUri, type: "string" };
      const registry = new SchemaRegistry().with(schema, { retrievalUri: "https://example.com/a" });
      schema.type = "number";

      expect(validatorFor(await compile(registry, "https://example.com/a"))("foo")).to.equal(true);
    });

    test("a schema that isn't JSON is an error when it's added", () => {
      /** @type Record<string, any> */
      const schema = { $schema: v1DialectUri };
      schema.self = schema;

      expect(() => new SchemaRegistry().with(schema)).to.throw(TypeError);
    });

    test("an edit is without and then with", async () => {
      const registry = new SchemaRegistry()
        .with(v1({ type: "string" }), { retrievalUri: "https://example.com/a" })
        .without("https://example.com/a")
        .with(v1({ type: "number" }), { retrievalUri: "https://example.com/a" });

      expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(true);
    });

    test("removing a retrieval URI that isn't in the registry does nothing", () => {
      const registry = new SchemaRegistry();

      expect(registry.without("https://example.com/a")).to.equal(registry);
    });
  });

  describe("combining", () => {
    test("concat has every registry's schemas", async () => {
      const registry = registryOf(v1({ $id: "https://example.com/a", $ref: "b" }))
        .concat(registryOf(v1({ $id: "https://example.com/b", type: "string" })));

      expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
    });

    test("concat shares schemas, so a schema two registries share is in it once", () => {
      const registry = new SchemaRegistry().with(v1({}), { retrievalUri: "https://example.com/a" });
      const combined = registry.concat(registry.with(v1({}), { retrievalUri: "https://example.com/b" }));

      expect([...combined].map((entry) => entry.retrievalUri)).to.eql(["https://example.com/a", "https://example.com/b"]);
      expect([...combined][0]).to.equal([...registry][0]);
    });

    test("concat with different schemas with the same retrieval URI is an error", () => {
      const registry = new SchemaRegistry().with(v1({}), { retrievalUri: "https://example.com/a" });
      const other = new SchemaRegistry().with(v1({}), { retrievalUri: "https://example.com/a" });

      expect(() => registry.concat(other)).to.throw("https://example.com/a");
    });

    test("a registry iterates over its schemas as JSON text", () => {
      const registry = new SchemaRegistry().with(v1({}), { retrievalUri: "https://example.com/a", origin: "a.schema.json" });

      expect([...registry]).to.eql([{
        schema: JSON.stringify(v1({}), null, "  "),
        retrievalUri: "https://example.com/a",
        dialectUri: undefined,
        origin: "a.schema.json"
      }]);
    });

    test("a registry made from another's entries shares them", async () => {
      const registry = registryOf(v1({ $id: "https://example.com/a" }));
      const copy = new SchemaRegistry([...registry]);

      const first = (await browse(new Hyperjump({ ...jsonSchema, registry }), "https://example.com/a", { reference: "manual" })).document;
      const second = (await browse(new Hyperjump({ ...jsonSchema, registry: copy }), "https://example.com/a", { reference: "manual" })).document;
      expect(second).to.equal(first);
    });
  });

  describe("sessions", () => {
    test("a session sees the registries it was created with", async () => {
      const registry = new SchemaRegistry().with(v1({ type: "string" }), { retrievalUri: "https://example.com/a" });
      const before = new Hyperjump({ ...jsonSchema, registry });

      const edited = registry.without("https://example.com/a")
        .with(v1({ type: "number" }), { retrievalUri: "https://example.com/a" })
        .with(v1({}), { retrievalUri: "https://example.com/b" });
      const after = new Hyperjump({ ...jsonSchema, registry: edited });

      await expect(browse(before, "https://example.com/b", { reference: "manual" }).then(({ document }) => document)).rejects.toMatchObject({ cause: { code: "ERR_RETRIEVAL_NOT_ALLOWED" } });
      await expect(browse(after, "https://example.com/b", { reference: "manual" }).then(({ document }) => document)).resolves.toBeDefined();
      expect((await browse(after, "https://example.com/a", { reference: "manual" })).document).not.to.equal((await browse(before, "https://example.com/a", { reference: "manual" })).document);
    });

    test("a session registry is only seen by that session", async () => {
      const registry = registryOf(v1({ $id: "https://example.com/a", type: "string" }));

      expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
      await expect(compileSchema(jsonSchema, "https://example.com/a")).rejects.toMatchObject({ cause: { code: "ERR_RETRIEVAL_NOT_ALLOWED" } });
    });

    test("the config's registry", async () => {
      jsonSchema = offline({ registry: registryOf(v1({ $id: "https://example.com/a" })) });

      await expect(compileSchema(jsonSchema, "https://example.com/a")).resolves.toBeDefined();
    });

    test("a URI in both the session's registry and the config's is an error", async () => {
      jsonSchema = offline({ registry: registryOf(v1({ $id: "https://example.com/a" })) });
      const registry = registryOf(v1({ $id: "https://example.com/a" }));

      await expect(compile(registry, "https://example.com/a")).rejects.toThrow("More than one schema in the registry is found by 'https://example.com/a'");
    });

    test("schemas found by the same URI are a duplicate-id problem in each of them", async () => {
      /** @type (origin: string) => { schema: string; origin: string } */
      const entry = (origin) => ({ schema: `{ "$schema": "${v1DialectUri}", "$id": "https://example.com/a" }`, origin });
      const registry = new SchemaRegistry([entry("/work/a.schema.json"), entry("/work/b.schema.json")]);

      await expect(compile(registry, "https://example.com/a")).rejects.toMatchObject({
        name: "SchemaError",
        messages: [
          { ruleId: "duplicate-id", documentUri: "https://example.com/a", origin: "/work/a.schema.json", place: { start: { line: 1, column: 51 } } },
          { ruleId: "duplicate-id", documentUri: "https://example.com/a", origin: "/work/b.schema.json", place: { start: { line: 1, column: 51 } } }
        ]
      });
    });

    test("a schema found by its retrieval URI as well as another's $id has no place for it", async () => {
      const registry = new SchemaRegistry()
        .with(`{ "$schema": "${v1DialectUri}", "$id": "https://example.com/a" }`)
        .with(`{ "$schema": "${v1DialectUri}" }`, { retrievalUri: "https://example.com/a" });

      const error = await compile(registry, "https://example.com/a").catch((/** @type unknown */ error) => error);
      expect(/** @type {{ messages: { place?: unknown }[] }} */ (error).messages.map((message) => message.place !== undefined)).to.eql([true, false]);
    });

    test("the config's registry as the session's", async () => {
      const registry = registryOf(v1({ $id: "https://example.com/a" }));
      jsonSchema = offline({ registry });

      await expect(compile(registry, "https://example.com/a")).resolves.toBeDefined();
    });

    test("a schema is resolved once for every session", async () => {
      const registry = registryOf(v1({ $id: "https://example.com/a" }));

      const first = (await browse(new Hyperjump({ ...jsonSchema, registry }), "https://example.com/a", { reference: "manual" })).document;
      const second = (await browse(new Hyperjump({ ...jsonSchema, registry }), "https://example.com/a", { reference: "manual" })).document;

      expect(second).to.equal(first);
    });

    test("a schema is resolved once for every registry it's in", async () => {
      const registry = registryOf(v1({ $id: "https://example.com/a" }));
      const edited = registry.with(v1({}), { retrievalUri: "https://example.com/b" });

      const first = (await browse(new Hyperjump({ ...jsonSchema, registry }), "https://example.com/a", { reference: "manual" })).document;
      const second = (await browse(new Hyperjump({ ...jsonSchema, registry: edited }), "https://example.com/a", { reference: "manual" })).document;

      expect(second).to.equal(first);
    });
  });

  describe("dialects", () => {
    const dialectUri = "https://example.com/dialect";

    /** @type DialectConfig */
    const dialect = { uri: dialectUri, keywords: { $id: idKeyword }, unknownKeywords: "error" };

    test("a schema whose dialect isn't defined says which dialect it needs", async () => {
      const registry = registryOf({ $schema: dialectUri, $id: "https://example.com/a" });

      await expect(compile(registry, "https://example.com/a")).rejects.toThrow(dialectUri);
    });

    test("each config identifies a schema with its own dialects", async () => {
      const registry = registryOf({ $schema: dialectUri, $id: "https://example.com/a" });
      const other = offline({ dialects: [v1Dialect, dialect] });

      await expect(compileSchema(other, "https://example.com/a", { registry })).resolves.toBeDefined();
      await expect(compile(registry, "https://example.com/a")).rejects.toThrow("'https://example.com/a' is in the registry, but it can't be identified until the 'https://example.com/dialect' dialect is defined");
    });

    describe("from a meta-schema in the same registry", () => {
      const metaDialectUri = "https://example.com/meta-dialect";
      const coreVocabularyUri = "https://example.com/vocab/core";

      /** @type (vocabularies?: Record<string, boolean>) => Json */
      const metaSchema = (vocabularies = { [coreVocabularyUri]: true }) => ({
        $schema: metaDialectUri,
        $id: dialectUri,
        $vocabulary: vocabularies
      });

      /** @type Json */
      const schema = { $schema: dialectUri, $id: "https://example.com/a", type: "string" };

      /** @type DialectConfig */
      const metaDialect = {
        uri: metaDialectUri,
        keywords: { $id: idKeyword, $vocabulary: vocabularyKeyword },
        unknownKeywords: "annotation",
        vocabularies: {
          [coreVocabularyUri]: { keywords: { $id: idKeyword, type: typeKeyword } }
        }
      };

      beforeEach(() => {
        jsonSchema = offline({ dialects: [v1Dialect, metaDialect] });
      });

      test("a schema is identified with the dialect its meta-schema defines", async () => {
        const registry = registryOf(metaSchema(), schema);

        expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
      });

      test("a schema added before its meta-schema", async () => {
        const before = registryOf(schema);
        const registry = before.with(metaSchema());

        expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
        // The schema can't be identified without the meta-schema
        await expect(compile(before, "https://example.com/a")).rejects.toThrow("'https://example.com/a' is in the registry, but it can't be identified until the 'https://example.com/dialect' dialect is defined");
      });

      test("removing the meta-schema", async () => {
        const registry = new SchemaRegistry()
          .with(metaSchema(), { retrievalUri: dialectUri })
          .with(schema);

        await expect(compile(registry.without(dialectUri), "https://example.com/a")).rejects.toThrow(dialectUri);
        expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
      });

      test("replacing the meta-schema", async () => {
        const registry = new SchemaRegistry()
          .with(metaSchema(), { retrievalUri: dialectUri })
          .with(schema)
          .without(dialectUri)
          .with(metaSchema(), { retrievalUri: dialectUri });

        expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
      });

      test("a meta-schema in the config's registry identifies the session's schemas", async () => {
        jsonSchema = offline({ dialects: [v1Dialect, metaDialect], registry: registryOf(metaSchema()) });
        const registry = registryOf(schema);

        expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
      });

      test("a meta-schema replaced in the config's registry", async () => {
        jsonSchema = offline({ dialects: [v1Dialect, metaDialect], registry: registryOf(metaSchema({})) });
        const registry = registryOf(schema);
        await expect(compile(registry, "https://example.com/a")).rejects.toThrow(/^A schema in a registry needs an '\$id' or a retrieval URI$/);

        jsonSchema = offline({ dialects: [v1Dialect, metaDialect], registry: registryOf(metaSchema()) });
        expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
      });

      test("a meta-schema in the session's registry identifies the config's schemas", async () => {
        jsonSchema = offline({ dialects: [v1Dialect, metaDialect], registry: new SchemaRegistry().with(schema, { retrievalUri: "https://example.com/b" }) });
        const registry = registryOf(metaSchema());

        expect(validatorFor(await compile(registry, "https://example.com/a"))(42)).to.equal(false);
        expect(validatorFor(await compile(registry, "https://example.com/b"))(42)).to.equal(false);
      });

      test("a meta-schema that requires a vocabulary that isn't supported is a schema, but not a dialect", async () => {
        const registry = new SchemaRegistry().with(metaSchema({ "https://example.com/vocab/unknown": true }), { retrievalUri: dialectUri });

        await expect(compile(registry, dialectUri)).resolves.toBeDefined();

        const withSchema = registry.with({ $schema: dialectUri, $id: "https://example.com/uses-it" });
        await expect(compile(withSchema, "https://example.com/uses-it")).rejects.toMatchObject({
          messages: [{ ruleId: "unknown-dialect", message: expect.stringContaining("https://example.com/vocab/unknown") }]
        });
      });
    });
  });

  describe("problems", () => {
    test("a schema with problems can't be retrieved", async () => {
      const registry = registryOf(v1({ $id: "https://example.com/a", type: 42 }));

      await expect(compile(registry, "https://example.com/a")).rejects.toMatchObject({
        messages: [{ ruleId: "https://json-schema.org/keyword/type", severity: "error", documentUri: "https://example.com/a" }]
      });
    });

    test("a problem in a schema added as text has its position", async () => {
      const registry = registryOf(JSON.stringify(v1({ $id: "https://example.com/a", type: 42 }), null, "  "));

      await expect(compile(registry, "https://example.com/a")).rejects.toMatchObject({
        messages: [{ ruleId: "https://json-schema.org/keyword/type", place: { start: { line: 4 } } }]
      });
    });

    // Its text is made by the registry, so a position in it wouldn't be one
    // the schema's author could find
    test("a problem in a schema added as a value has no position", async () => {
      const registry = registryOf(v1({ $id: "https://example.com/a", type: 42 }));

      const error = await compile(registry, "https://example.com/a").catch((/** @type unknown */ error) => error);
      expect(error).toMatchObject({ messages: [{ ruleId: "https://json-schema.org/keyword/type" }] });
      expect(/** @type {{ messages: { place?: unknown }[] }} */ (error).messages[0].place).to.equal(undefined);
    });

    // So a tool can say which file a problem is in
    test("a problem has the schema's origin", async () => {
      const registry = new SchemaRegistry([{ schema: v1({ $id: "https://example.com/a", type: 42 }), origin: "schemas/a.schema.json" }]);

      await expect(compile(registry, "https://example.com/a")).rejects.toMatchObject({
        messages: [{ documentUri: "https://example.com/a", origin: "schemas/a.schema.json" }]
      });
    });

    test("the schema's document has its origin", async () => {
      const registry = new SchemaRegistry([{ schema: v1({ $id: "https://example.com/a" }), origin: "schemas/a.schema.json" }]);
      const session = new Hyperjump({ ...offline(), registry });
      const document = (await browse(session, "https://example.com/a", { reference: "manual" })).document;

      expect(/** @type JsonSchemaDocumentNode */ (/** @type unknown */ (document)).origin).to.equal("schemas/a.schema.json");
    });

    test("invalid JSON is an error when it's found by its retrieval URI", async () => {
      const registry = new SchemaRegistry().with("{", { retrievalUri: "https://example.com/a" });

      await expect(compile(registry, "https://example.com/a")).rejects.toMatchObject({
        messages: [
          { source: "json", message: "Object is missing its closing brace", documentUri: "https://example.com/a" },
          { source: "json-schema", ruleId: "missing-dialect" }
        ]
      });
    });
  });
});

/**
 * Nothing in these tests is retrieved, so a lookup that should find a
 * registry schema and doesn't is refused right away.
 *
 * @type (options?: JsonSchemaOptions & { registry?: SchemaRegistry }) => JsonSchemaConfig
 */
const offline = ({ registry, ...options } = {}) => jsonSchemaConfig({
  dialects: [v1Dialect],
  ...options,
  allowRetrieval: [],
  registry
});

/** @type (properties: Record<string, Json>) => Json */
const v1 = (properties) => ({ $schema: v1DialectUri, ...properties });
