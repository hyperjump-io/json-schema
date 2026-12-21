import { describe, test, expect } from "vitest";
import { fromJs } from "@hyperjump/browser";
import { jsonSchemaConfig } from "../json-schema.js";
import { SchemaRegistry } from "../registry/schema-registry.js";
import { v1Dialect, v1DialectUri } from "../dialects/v1/index.js";
import { BASIC } from "../output/index.js";
import { compile, restore, serialize } from "./compile.js";
import { annotate, annotator, validate, validator } from "./validate.js";
import { annotatorFor, validatorFor } from "./validate-compiled.js";
import { bundle } from "./bundle.js";
import { lint } from "./lint.js";
import { noUrl } from "../identifiers.js";
import { annotation } from "../annotation.js";

/**
 * @import { Json } from "@hyperjump/browser"
 * @import { BasicOutput } from "../output/output-format.d.ts"
 */

const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect], allowRetrieval: [] });

/** @type (properties: Record<string, Json>) => Record<string, Json> */
const v1 = (properties) => ({ $schema: v1DialectUri, ...properties });

describe("operations", () => {
  describe("schemas as values", () => {
    test("a schema without an $id is identified by a urn:uuid: URI", async () => {
      const output = /** @type BasicOutput */ (await validate(jsonSchema, v1({ type: "string" }), 42, { output: BASIC }));

      expect(output.valid).to.equal(false);
      expect(output.errors[0]).to.include({ instanceLocation: "" });
      expect(/** @type {{ absoluteKeywordLocation: string }} */ (output.errors[0]).absoluteKeywordLocation).to.match(/^urn:uuid:[0-9a-f-]{36}#\/type$/);
    });

    test("each call identifies a schema without an $id differently", async () => {
      const a = await compile(jsonSchema, v1({}));
      const b = await compile(jsonSchema, v1({}));

      expect(a.uri).to.not.equal(b.uri);
    });

    test("a schema with an $id is identified by it", async () => {
      const compiled = await compile(jsonSchema, v1({ $id: "https://example.com/value", $defs: { a: { type: "string" } }, $ref: "#/$defs/a" }));

      expect(compiled.uri).to.equal("https://example.com/value#");
      expect(validatorFor(compiled)(42)).to.equal(false);
    });

    test("a schema can reference schemas in a registry", async () => {
      const registry = new SchemaRegistry().with(v1({ $id: "https://example.com/string", type: "string" }));

      expect(await validate(jsonSchema, v1({ $ref: "https://example.com/string" }), 42, { registry })).to.equal(false);
    });

    test("an $id a registry also has is an error, even if they're identical", async () => {
      const schema = v1({ $id: "https://example.com/both", type: "string" });
      const registry = new SchemaRegistry().with(schema);

      await expect(validate(jsonSchema, schema, 42, { registry })).rejects.toThrow("More than one schema in the registry is found by 'https://example.com/both'");
    });

    test("an $id the config's registry has is an error", async () => {
      const other = jsonSchemaConfig({
        dialects: [v1Dialect],
        allowRetrieval: [],
        registry: new SchemaRegistry().with(v1({ $id: "https://example.com/both" }))
      });

      await expect(validate(other, v1({ $id: "https://example.com/both" }), 42)).rejects.toThrow("More than one schema in the registry is found by 'https://example.com/both'");
    });

    test("a schema is copied, so changing it afterward has no effect", async () => {
      const schema = v1({ type: "string" });
      const check = await validator(jsonSchema, schema);
      schema.type = "number";

      expect(check(42)).to.equal(false);
    });

    test("a boolean schema, with its dialect", async () => {
      const v1 = jsonSchemaConfig({ dialects: [v1Dialect], allowRetrieval: [] });

      expect(await validate(v1, true, 42, { dialectUri: v1DialectUri })).to.equal(true);
      expect(await validate(v1, false, 42, { dialectUri: v1DialectUri })).to.equal(false);
    });

    test("a boolean schema without a dialect", async () => {
      const v1 = jsonSchemaConfig({ dialects: [v1Dialect], allowRetrieval: [] });
      await expect(validate(v1, true, 42)).rejects.toMatchObject({ messages: [{ ruleId: "missing-dialect" }] });
    });
  });

  describe("sessions", () => {
    test("each call has its own session", async () => {
      const registry = new SchemaRegistry().with(v1({ $id: "https://example.com/shared", type: "string" }));

      expect(await validate(jsonSchema, "https://example.com/shared", 42, { registry })).to.equal(false);
      await expect(validate(jsonSchema, "https://example.com/shared", 42)).rejects.toMatchObject({ cause: { code: "ERR_RETRIEVAL_NOT_ALLOWED" } });
    });
  });

  describe("inputs", () => {
    const schema = v1({ type: "object", properties: { a: { type: "string" } } });

    test("a value", async () => {
      expect(await validate(jsonSchema, schema, { a: 1 })).to.equal(false);
    });

    test("JSON text", async () => {
      const output = await validate(jsonSchema, schema, `{ "a": 1 }`, { input: "json", output: BASIC });

      expect(output.valid).to.equal(false);
      expect(output.errors[0].place).to.deep.include({ start: { line: 1, column: 8, offset: 7 } });
    });

    test("JSON text with a syntax error is invalid", async () => {
      expect(await validate(jsonSchema, schema, `{ "a": "b", }`, { input: "json" })).to.equal(false);
    });

    test("a node", async () => {
      expect(await validate(jsonSchema, schema, fromJs({ a: "b" }, noUrl), { input: "node" })).to.equal(true);
    });

    test("an input that isn't one", async () => {
      const compiled = await compile(jsonSchema, schema);

      expect(() => validatorFor(compiled, /** @type any */ ({ input: "yaml" }))).to.throw(TypeError);
    });
  });

  describe("annotating", () => {
    const schema = v1({ title: "root" });

    test("a value", async () => {
      const { output, status, node } = await annotate(jsonSchema, schema, {});

      expect(output).to.equal(true);
      expect(status).to.equal("success");
      expect(annotation(jsonSchema, node, "title")).to.eql(["root"]);
    });

    test("JSON text", async () => {
      const annotateText = await annotator(jsonSchema, schema, { input: "json" });
      const { output, status, node } = annotateText(`{ "a": 1, }`);

      expect(output).to.equal(false);
      expect(status).to.equal("recovered");
      expect(annotation(jsonSchema, node, "title")).to.eql(["root"]);
    });

    test("a node is annotated where it is", async () => {
      const node = fromJs({}, noUrl);
      const result = annotatorFor(await compile(jsonSchema, schema), { input: "node" })(node);

      expect(result).to.include({ output: true, status: "success", node });
      expect(annotation(jsonSchema, node, "title")).to.eql(["root"]);
    });

    describe("what's evaluated", () => {
      /** @type (schema: Record<string, Json>, instance: Json, ...path: string[]) => Promise<Set<string | number> | undefined> */
      const evaluated = async (schema, instance, ...path) => {
        const { node } = await annotate(jsonSchema, v1(schema), instance, { evaluated: true });
        /** @type any */
        let at = node;
        for (const name of path) {
          at = at.children.find((/** @type any */ property) => property.children[0].value === name).children[1];
        }
        return at.data?.evaluated;
      };

      test("only when it's asked for", async () => {
        const { node } = await annotate(jsonSchema, v1({ properties: { a: true } }), { a: 1 });

        expect(node.data?.evaluated).to.equal(undefined);
      });

      test("what a schema marks", async () => {
        const schema = { properties: { a: true }, patternProperties: { "^b": true } };

        expect(await evaluated(schema, { a: 1, b: 2, c: 3 })).to.eql(new Set(["a", "b"]));
      });

      test("items", async () => {
        expect(await evaluated({ prefixItems: [true] }, [1, 2])).to.eql(new Set([0]));
      });

      test("a property whose schema has only a description", async () => {
        expect(await evaluated({ properties: { a: { description: "A" } } }, { a: 1, b: 2 })).to.eql(new Set(["a"]));
      });

      test("additionalProperties: true", async () => {
        expect(await evaluated({ properties: { a: true }, additionalProperties: true }, { a: 1, b: 2 })).to.eql(new Set(["a", "b"]));
      });

      test("every application to an object", async () => {
        /** @type Record<string, Json> */
        const schema = {
          allOf: [
            { properties: { a: { properties: { x: true } } } },
            { properties: { a: { properties: { y: true } } } }
          ]
        };

        expect(await evaluated(schema, { a: { x: 1, y: 2, z: 3 } }, "a")).to.eql(new Set(["x", "y"]));
      });

      test("not what a failing schema marks", async () => {
        /** @type Record<string, Json> */
        const schema = { oneOf: [{ properties: { x: true }, required: ["z"] }, { properties: { y: true } }] };

        expect(await evaluated(schema, { x: 1, y: 2 })).to.eql(new Set(["y"]));
      });

      test("an object nothing marks", async () => {
        expect(await evaluated({ type: "object" }, { a: 1 })).to.eql(new Set());
        expect(await evaluated({ properties: { a: true } }, { a: { b: 1 } }, "a")).to.eql(new Set());
      });

      test("not on what isn't an object or an array", async () => {
        expect(await evaluated({ properties: { a: true } }, { a: 1 }, "a")).to.equal(undefined);
      });

      test("not on an invalid instance", async () => {
        expect(await evaluated({ properties: { a: true }, required: ["b"] }, { a: 1 })).to.equal(undefined);
      });
    });
  });

  test("serialize and restore", async () => {
    const compiled = await compile(jsonSchema, v1({ $id: "https://example.com/kept", type: "string" }));
    const restored = restore(jsonSchema, JSON.parse(JSON.stringify(serialize(compiled))));

    expect(restored.uri).to.equal(compiled.uri);
    expect(validatorFor(restored)(42)).to.equal(false);
  });

  test("restored validators are isolated from changes to the serialized kernel", async () => {
    const compiled = await compile(jsonSchema, v1({ type: "string" }));
    const serialized = JSON.parse(JSON.stringify(serialize(compiled)));

    const first = restore(jsonSchema, serialized);
    const second = restore(jsonSchema, serialized);
    const check = validatorFor(first);

    expect(check(42)).to.equal(false);

    serialized.schemas[serialized.uri] = true;

    expect.soft(check(42)).to.equal(false);
    expect.soft(validatorFor(second)(42)).to.equal(false);
    expect.soft(validatorFor(second)("hello")).to.equal(true);

    const output = validatorFor(first, { output: BASIC })(42);
    expect.soft(output.valid).to.equal(false);
    expect.soft(output.errors).not.to.have.length(0);
    expect.soft(serialize(first)).to.eql(serialize(compiled));
  });

  test("restoring with a URI isolates nested kernel expressions", async () => {
    const compiled = await compile(jsonSchema, v1({ const: { value: 1 } }));
    const serialized = JSON.parse(JSON.stringify(serialize(compiled)));

    const restored = restore(jsonSchema, serialized, {
      uri: "https://example.com/restored"
    });

    const group = serialized.schemas[serialized.uri].keywords.find(
      (/** @type {{ expression: { op: string } }} */ keyword) => keyword.expression.op === "equals"
    );

    group.expression.value.value = 2;

    const check = validatorFor(restored);
    expect.soft(check({ value: 1 })).to.equal(true);
    expect.soft(check({ value: 2 })).to.equal(false);
  });

  test("restoring preserves nested arrays and prototype-named properties", async () => {
    const value = { ["__proto__"]: { items: [1, 2] } };
    const compiled = await compile(jsonSchema, v1({ const: value }));
    const serialized = JSON.parse(JSON.stringify(serialize(compiled)));
    const restored = restore(jsonSchema, serialized);

    expect(serialize(restored)).to.eql(serialize(compiled));

    const group = serialized.schemas[serialized.uri].keywords.find(
      (/** @type {{ expression: { op: string } }} */ keyword) => keyword.expression.op === "equals"
    );

    group.expression.value["__proto__"].items.push(3);

    const check = validatorFor(restored);
    expect(check(value)).to.equal(true);
    expect(check({ ["__proto__"]: { items: [1, 2, 3] } })).to.equal(false);
    expect(serialize(restored)).to.eql(serialize(compiled));
  });

  test("bundle a schema given as a value", async () => {
    const registry = new SchemaRegistry().with(v1({ $id: "https://example.com/string", type: "string" }));
    const bundled = /** @type Record<string, Json> */ (await bundle(jsonSchema, v1({ $id: "https://example.com/main", $ref: "string" }), { registry }));

    expect(Object.keys(/** @type Record<string, Json> */ (bundled.$defs))).to.eql(["https://example.com/string"]);
  });

  test("lint", async () => {
    const registry = new SchemaRegistry().with(v1({ $id: "https://example.com/lint", type: "object", properties: { name: { type: "string" } }, required: ["nmae"] }));
    const messages = await lint(jsonSchema, "https://example.com/lint", { registry });

    expect(messages.map(({ ruleId }) => ruleId)).to.include("required-property-not-defined");
  });

  test("lint a schema given as a value", async () => {
    const messages = await lint(jsonSchema, v1({ type: "object", properties: { name: { type: "string" } }, required: ["nmae"] }));

    expect(messages.map(({ ruleId }) => ruleId)).to.eql(["required-property-not-defined"]);
    expect(messages[0].uri).to.match(/^urn:uuid:/);
    expect(messages[0].place).to.equal(undefined);
  });

  test("lint a schema value with problems", async () => {
    const messages = await lint(jsonSchema, v1({ type: "nope" }));

    expect(messages.map(({ ruleId, severity }) => [ruleId, severity])).to.eql([["https://json-schema.org/keyword/type", "error"]]);
    expect(messages[0].uri).to.match(/^urn:uuid:/);
  });
});
