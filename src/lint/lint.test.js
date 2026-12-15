import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, test, beforeAll, afterAll, expect } from "vitest";
import { jsonSchemaConfig } from "../json-schema.js";
import { SchemaRegistry } from "../registry/schema-registry.js";
import { v1Dialect, v1DialectUri } from "../dialects/v1/index.js";
import recommended from "./recommended.js";
import thenElseWithoutIf from "./rules/then-else-without-if.js";
import referenceWithoutTarget from "./rules/reference-without-target.js";
import unknownProperty from "./rules/unknown-property.js";
import { lint } from "../operations/lint.js";

/**
 * @import { JsonSchemaConfig } from "../json-schema.d.ts"
 */

const a = `{
  "$schema": "${v1DialectUri}",
  "$id": "https://example.com/a",
  "then": { "type": "string" }
}`;

describe("lint", () => {
  // Each schema applies the next one twice, so following every path to the
  // last one doubles at each level. A schema is followed once. The levels
  // are enough that following every path takes seconds, and not so many
  // that it would hang the tests instead of failing them.
  test.each([
    ["allOf", 16, (/** @type string */ next, /** @type number */ index) => ({ allOf: [{ $ref: next }, { title: "x", $ref: next, properties: { [`p${index}`]: true } }] })],
    ["anyOf", 11, (/** @type string */ next, /** @type number */ index) => ({ anyOf: [{ $ref: next }, { $ref: next, required: [`p${index}`], properties: { [`p${index}`]: { type: "string" } } }] })],
    ["oneOf", 16, (/** @type string */ next, /** @type number */ index) => ({ oneOf: [{ $ref: next }, { $ref: next, type: "object", required: [`p${index}`] }] })]
  ])("schemas that each apply the next one twice with %s", { timeout: 2000 }, async (_name, levels, schemaFor) => {
    /** @type Record<string, unknown> */
    const $defs = { [`d${levels}`]: { type: "object", properties: { z: { type: "integer" } } } };
    for (let index = 0; index < levels; index++) {
      $defs[`d${index}`] = schemaFor(`#/$defs/d${index + 1}`, index);
    }
    const schema = JSON.stringify({
      $schema: v1DialectUri,
      $id: "https://example.com/twice",
      type: "object",
      properties: { a: { $ref: "#/$defs/d0", unevaluatedProperties: false, required: ["z"], default: { z: 1 } } },
      $defs
    });

    await expect(lint(jsonSchemaWith(schema), "https://example.com/twice", { plugins: [recommended] })).resolves.toBeDefined();
  });

  test("results are plain data", async () => {
    expect(await lint(jsonSchemaWith(a), "https://example.com/a", { plugins: [thenElseWithoutIf] })).to.eql([{
      source: "json-schema-lint",
      ruleId: "then-else-without-if",
      severity: "warn",
      uri: "https://example.com/a",
      place: { start: { line: 4, column: 3, offset: 81 }, end: { line: 4, column: 31, offset: 109 } },
      location: "https://example.com/a#/then",
      message: "'then' has no effect without 'if'",
      url: "https://hyperjump.io/json-schema/linting/rules/then-else-without-if/"
    }]);
  });

  test("a schema given as a value says where by location", async () => {
    const results = await lint(jsonSchemaWith(a), { $schema: v1DialectUri, properties: { a: { then: true } } }, { plugins: [thenElseWithoutIf] });

    expect(results.map(({ place, location }) => ({ place, location }))).to.eql([{ place: undefined, location: `${results[0].uri}#/properties/a/then` }]);
  });

  test("a schema problem says where by location", async () => {
    const results = await lint(jsonSchemaWith(a), { $schema: v1DialectUri, properties: { a: { type: "nope" } } });

    expect(results.map(({ location }) => location)).to.eql([`${results[0].uri}#/properties/a/type`]);
  });

  test("the recommended preset by default", async () => {
    const results = await lint(jsonSchemaWith(a), "https://example.com/a");

    expect(results.map((result) => result.ruleId)).to.eql(["then-else-without-if"]);
  });

  test("a preset with a rule adjusted after it", async () => {
    const results = await lint(jsonSchemaWith(a), "https://example.com/a", {
      plugins: [recommended, [thenElseWithoutIf, ["error"]]]
    });

    expect(results.map((result) => [result.ruleId, result.severity])).to.eql([["then-else-without-if", "error"]]);
  });

  test("a rule that's off", async () => {
    const results = await lint(jsonSchemaWith(a), "https://example.com/a", {
      plugins: [recommended, [thenElseWithoutIf, ["off"]]]
    });

    expect(results).to.eql([]);
  });

  test("the whole document, including definitions nothing references", async () => {
    const results = await lint(jsonSchemaWith(`{
      "$schema": "${v1DialectUri}",
      "$id": "https://example.com/main",
      "$defs": { "unused": { "then": { "type": "string" } } }
    }`), "https://example.com/main", { plugins: [thenElseWithoutIf] });

    expect(results).to.have.length(1);
  });

  test("the whole document, whatever the fragment", async () => {
    const results = await lint(jsonSchemaWith(`{
      "$schema": "${v1DialectUri}",
      "$id": "https://example.com/main",
      "then": { "type": "string" },
      "$defs": { "foo": { "else": true } }
    }`), "https://example.com/main#/$defs/foo", { plugins: [thenElseWithoutIf] });

    expect(results).to.have.length(2);
  });

  test("a document it references isn't linted, but rules can see it", async () => {
    const results = await lint(jsonSchemaWith(`{
      "$schema": "${v1DialectUri}",
      "$id": "https://example.com/main",
      "properties": {
        "foo": { "$ref": "other" },
        "bar": { "$ref": "other#/$defs/missing" }
      }
    }`, `{
      "$schema": "${v1DialectUri}",
      "$id": "https://example.com/other",
      "then": { "type": "string" }
    }`), "https://example.com/main", { plugins: [thenElseWithoutIf, referenceWithoutTarget] });

    expect(results.map((result) => [result.uri, result.ruleId])).to.eql([
      ["https://example.com/main", "reference-without-target"]
    ]);
  });

  test("configuration comments apply", async () => {
    const results = await lint(jsonSchemaWith(`{
      "$schema": "${v1DialectUri}",
      "$id": "https://example.com/main",
      "$comment": "json-schema-lint-disable then-else-without-if",
      "then": { "type": "string" }
    }`), "https://example.com/main", { plugins: [thenElseWithoutIf] });

    expect(results).to.eql([]);
  });

  test("a document's schema problems are returned, not thrown", async () => {
    const results = await lint(jsonSchemaWith(`{
      "$schema": "${v1DialectUri}",
      "$id": "https://example.com/bad",
      "minLength": -1
    }`), "https://example.com/bad");

    expect(results).toMatchObject([{
      source: "json-schema",
      ruleId: "https://json-schema.org/keyword/minLength",
      severity: "error",
      uri: "https://example.com/bad"
    }]);
  });

  describe("instances", () => {
    const person = `{
      "$schema": "${v1DialectUri}",
      "$id": "https://example.com/person",
      "type": "object",
      "properties": { "name": { "type": "string" } }
    }`;

    test("a value with the schema option", async () => {
      const results = await lint(jsonSchemaWith(person), { name: "a", nmae: "a" }, { schema: "https://example.com/person", plugins: [unknownProperty] });

      expect(results).toMatchObject([{
        source: "json-schema-lint",
        ruleId: "unknown-property",
        severity: "warn",
        place: undefined,
        location: `${results[0].uri}#/nmae`,
        message: "The schema doesn't describe 'nmae'"
      }]);
    });

    test("a value whose $schema isn't a dialect", async () => {
      const results = await lint(jsonSchemaWith(person), { $schema: "https://example.com/person", nmae: "a" }, { plugins: [unknownProperty] });

      expect(results.map(({ ruleId, location }) => [ruleId, location?.replace(/^.*#/, "")])).to.eql([["unknown-property", "/nmae"]]);
    });

    test("the schema option wins over a $schema that's a dialect", async () => {
      const results = await lint(jsonSchemaWith(person), { $schema: v1DialectUri, name: "a", then: true }, { schema: "https://example.com/person", plugins: [unknownProperty] });

      expect(results.map(({ message }) => message)).to.eql(["The schema doesn't describe 'then'"]);
    });

    test("a schema given by URI with the schema option", async () => {
      const results = await lint(jsonSchemaWith(person, a), "https://example.com/a", { schema: "https://example.com/person", plugins: [unknownProperty] });

      expect(results.map(({ message, place, location }) => [message, place, location])).to.eql([
        ["The schema doesn't describe '$id'", undefined, "https://example.com/a#/$id"],
        ["The schema doesn't describe 'then'", undefined, "https://example.com/a#/then"]
      ]);
    });

    test("an invalid instance gets its errors", async () => {
      const results = await lint(jsonSchemaWith(person), { name: 1, nmae: "a" }, { schema: "https://example.com/person", plugins: [unknownProperty] });

      expect(results).toMatchObject([{
        source: "json-schema",
        ruleId: "https://json-schema.org/keyword/type",
        severity: "error",
        location: `${results[0].uri}#/name`
      }]);
    });

    test("an instance whose schema has problems gets them", async () => {
      const results = await lint(jsonSchemaWith(), { a: 1 }, { schema: { $schema: v1DialectUri, minLength: -1 } });

      expect(results.map(({ ruleId, severity }) => [ruleId, severity])).to.eql([["https://json-schema.org/keyword/minLength", "error"]]);
    });

    test("schema rules don't lint instances, and instance rules don't lint schemas", async () => {
      const instance = await lint(jsonSchemaWith(person), { then: true }, { schema: { $schema: v1DialectUri, properties: { then: true } }, plugins: [thenElseWithoutIf, unknownProperty] });
      const schema = await lint(jsonSchemaWith(a), "https://example.com/a", { plugins: [thenElseWithoutIf, unknownProperty] });

      expect(instance).to.eql([]);
      expect(schema.map(({ ruleId }) => ruleId)).to.eql(["then-else-without-if"]);
    });

    test("the recommended preset by default", async () => {
      const results = await lint(jsonSchemaWith(person), { name: "a", nmae: "a" }, { schema: "https://example.com/person" });

      expect(results.map(({ ruleId }) => ruleId)).to.eql(["unknown-property"]);
    });
  });

  describe("files", () => {
    /** @type string */
    let directory;

    beforeAll(async () => {
      directory = await mkdtemp(join(tmpdir(), "json-schema-"));
    });

    afterAll(async () => {
      await rm(directory, { recursive: true });
    });

    test("JSON whose $schema isn't a dialect is an instance", async () => {
      await writeFile(join(directory, "person.schema.json"), JSON.stringify({ $schema: v1DialectUri, type: "object", properties: { name: { type: "string" } } }));
      const path = join(directory, "person.json");
      await writeFile(path, `{\n  "$schema": "./person.schema.json",\n  "nmae": "a"\n}`);
      const jsonSchema = jsonSchemaConfig({
        dialects: [v1Dialect],
        allowRetrieval: [pathToFileURL(join(directory, "/")).href]
      });

      const results = await lint(jsonSchema, pathToFileURL(path).href, { plugins: [unknownProperty] });

      expect(results).toMatchObject([{
        ruleId: "unknown-property",
        uri: pathToFileURL(path).href,
        place: { start: { line: 3, column: 3 } },
        location: `${pathToFileURL(path).href}#/nmae`
      }]);
    });

    test("an instance with a syntax error", async () => {
      await writeFile(join(directory, "person.schema.json"), JSON.stringify({ $schema: v1DialectUri, type: "object" }));
      const path = join(directory, "broken.json");
      await writeFile(path, `{ "$schema": "./person.schema.json", }`);
      const jsonSchema = jsonSchemaConfig({
        dialects: [v1Dialect],
        allowRetrieval: [pathToFileURL(join(directory, "/")).href]
      });

      const results = await lint(jsonSchema, pathToFileURL(path).href);

      expect(results).toMatchObject([{ source: "json", severity: "error", uri: pathToFileURL(path).href }]);
    });

    test("a document that isn't a schema", async () => {
      const path = join(directory, "instance.json");
      await writeFile(path, "{}");
      const jsonSchema = jsonSchemaConfig({
        allowRetrieval: [pathToFileURL(join(directory, "/")).href]
      });

      await expect(lint(jsonSchema, pathToFileURL(path).href)).rejects.toMatchObject({
        message: expect.stringContaining("isn't a schema"),
        cause: { code: "ERR_NOT_A_SCHEMA" }
      });
    });
  });
});

/** @type (...schemas: string[]) => JsonSchemaConfig */
const jsonSchemaWith = (...schemas) => {
  return jsonSchemaConfig({
    dialects: [v1Dialect],
    registry: new SchemaRegistry(schemas.map((schema) => ({ schema })))
  });
};
