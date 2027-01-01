import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, test, beforeAll, afterAll, expect } from "vitest";
import { jsonSchemaConfig } from "../json-schema.js";
import { SchemaRegistry } from "../registry/schema-registry.js";
import { v1Dialect, v1DialectUri } from "../dialects/v1/index.js";
import recommended from "./recommended.js";
import contradictoryLimits from "./rules/contradictory-limits.js";
import contradictoryTypes from "./rules/contradictory-types.js";
import falseThenElse from "./rules/false-then-else.js";
import impossibleValue from "./rules/impossible-value.js";
import invalidDefaultOrExample from "./rules/invalid-default-or-example.js";
import readOnlyAndWriteOnly from "./rules/read-only-and-write-only.js";
import singleValueRange from "./rules/single-value-range.js";
import missingSibling from "./rules/missing-sibling.js";
import referenceWithoutTarget from "./rules/reference-without-target.js";
import unknownValue from "./rules/unknown-value.js";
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
    expect(await lint(jsonSchemaWith(a), "https://example.com/a", { plugins: [missingSibling] })).to.eql([{
      source: "json-schema-lint",
      ruleId: "missing-sibling",
      severity: "warn",
      documentUri: "https://example.com/a",
      place: { start: { line: 4, column: 3, offset: 81 }, end: { line: 4, column: 31, offset: 109 } },
      valueLocation: "https://example.com/a#/then",
      message: "'then' has no effect without 'if'",
      helpUrl: "https://hyperjump.io/json-schema/linting/rules/missing-sibling/"
    }]);
  });

  test("a schema given as a value says where by location", async () => {
    const results = await lint(jsonSchemaWith(a), { $schema: v1DialectUri, properties: { a: { then: true } } }, { plugins: [missingSibling] });

    expect(results.map(({ valueLocation }) => valueLocation)).to.eql([`${results[0].documentUri}#/properties/a/then`]);
    // It isn't JSON text, so there's no position, and no `place` at all
    expect(Object.hasOwn(results[0], "place")).to.equal(false);
  });

  test("a schema problem says where by location", async () => {
    const results = await lint(jsonSchemaWith(a), { $schema: v1DialectUri, properties: { a: { type: "nope" } } }, { plugins: [missingSibling] });

    expect(results.map(({ valueLocation }) => valueLocation)).to.eql([`${results[0].documentUri}#/properties/a/type`]);
    expect(Object.hasOwn(results[0], "place")).to.equal(false);
  });

  test("the recommended preset by default", async () => {
    const results = await lint(jsonSchemaWith(a), "https://example.com/a");

    expect(results.map((result) => result.ruleId)).to.eql(["missing-sibling"]);
  });

  test("a preset with a rule adjusted after it", async () => {
    const results = await lint(jsonSchemaWith(a), "https://example.com/a", {
      plugins: [recommended, [missingSibling, ["error"]]]
    });

    expect(results.map((result) => [result.ruleId, result.severity])).to.eql([["missing-sibling", "error"]]);
  });

  test("a rule that's off", async () => {
    const results = await lint(jsonSchemaWith(a), "https://example.com/a", {
      plugins: [recommended, [missingSibling, ["off"]]]
    });

    expect(results).to.eql([]);
  });

  test("the whole document, including definitions nothing references", async () => {
    const results = await lint(jsonSchemaWith(`{
      "$schema": "${v1DialectUri}",
      "$id": "https://example.com/main",
      "$defs": { "unused": { "then": { "type": "string" } } }
    }`), "https://example.com/main", { plugins: [missingSibling] });

    expect(results).to.have.length(1);
  });

  test("the whole document, whatever the fragment", async () => {
    const results = await lint(jsonSchemaWith(`{
      "$schema": "${v1DialectUri}",
      "$id": "https://example.com/main",
      "then": { "type": "string" },
      "$defs": { "foo": { "else": true } }
    }`), "https://example.com/main#/$defs/foo", { plugins: [missingSibling] });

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
    }`), "https://example.com/main", { plugins: [missingSibling, referenceWithoutTarget] });

    expect(results.map((result) => [result.documentUri, result.ruleId])).to.eql([
      ["https://example.com/main", "reference-without-target"]
    ]);
  });

  test("configuration comments apply", async () => {
    const results = await lint(jsonSchemaWith(`{
      "$schema": "${v1DialectUri}",
      "$id": "https://example.com/main",
      "$comment": "json-schema-lint-disable missing-sibling",
      "then": { "type": "string" }
    }`), "https://example.com/main", { plugins: [missingSibling] });

    expect(results).to.eql([]);
  });

  describe("a schema given as a value, which has no positions", () => {
    const disable = "json-schema-lint-disable missing-sibling";
    const enable = "json-schema-lint-enable missing-sibling";

    /** @type (schema: any, plugins?: import("unified").PluggableList) => Promise<[string, string | undefined][]> */
    const lintValue = async (schema, plugins = [missingSibling]) => {
      const results = await lint(jsonSchemaWith(a), { $schema: v1DialectUri, ...schema }, { plugins });
      return results.map(({ ruleId, valueLocation }) => [ruleId, valueLocation?.replace(/^urn:uuid:[^#]*/, "")]);
    };

    /** @type [string, import("unified").Plugin<any, any>, object, string][] */
    const inOrder = [
      ["contradictory-limits", contradictoryLimits, { minimum: 5, maximum: 1 }, "#/maximum"],
      ["contradictory-limits", contradictoryLimits, { maximum: 1, minimum: 5 }, "#/minimum"],
      ["contradictory-limits", contradictoryLimits, { contains: true, minContains: 2, maxContains: 1 }, "#/maxContains"],
      ["contradictory-limits", contradictoryLimits, { maxContains: 1, minContains: 2, contains: true }, "#/minContains"],
      ["contradictory-types", contradictoryTypes, { type: "string", $ref: "#/$defs/a", $defs: { a: { type: "number" } } }, "#/$ref"],
      ["contradictory-types", contradictoryTypes, { $ref: "#/$defs/a", type: "string", $defs: { a: { type: "number" } } }, "#/type"],
      ["false-then-else", falseThenElse, { if: { type: "string" }, then: false, else: false }, "#/else"],
      ["false-then-else", falseThenElse, { if: { type: "string" }, else: false, then: false }, "#/then"],
      ["impossible-value", impossibleValue, { type: "string", $ref: "#/$defs/a", $defs: { a: { const: 1 } } }, "#/$ref"],
      ["impossible-value", impossibleValue, { $ref: "#/$defs/a", type: "string", $defs: { a: { const: 1 } } }, "#/type"],
      // The first example is rejected by the second keyword
      ["invalid-default-or-example", invalidDefaultOrExample, { $ref: "#/$defs/a", minLength: 2, maxLength: 2, $defs: { a: { examples: ["abc", "a"] } } }, "#/minLength"],
      ["read-only-and-write-only", readOnlyAndWriteOnly, { readOnly: true, writeOnly: true }, "#/writeOnly"],
      ["read-only-and-write-only", readOnlyAndWriteOnly, { writeOnly: true, readOnly: true }, "#/readOnly"],
      ["single-value-range", singleValueRange, { type: "number", minimum: 2, maximum: 2 }, "#/maximum"],
      ["single-value-range", singleValueRange, { type: "number", maximum: 2, minimum: 2 }, "#/minimum"]
    ];

    test.each(inOrder)("%s reports the same place as it does in text", async (ruleId, rule, schema, place) => {
      expect(await lintValue(schema, [rule])).to.eql([[ruleId, place]]);

      const text = JSON.stringify({ $schema: v1DialectUri, ...schema });
      const registry = new SchemaRegistry([{ schema: text, retrievalUri: "https://example.com/text" }]);
      const results = await lint(jsonSchemaWith(a), "https://example.com/text", { plugins: [rule], registry });
      expect(results.map(({ valueLocation }) => valueLocation?.replace(/^[^#]*/, ""))).to.eql([place]);
    });

    test("a configuration comment applies to its schema and what's in it", async () => {
      expect(await lintValue({ $comment: disable, then: true })).to.eql([]);
      // Wherever the comment is in the schema
      expect(await lintValue({ then: true, properties: { a: { then: true } }, $comment: disable })).to.eql([]);
    });

    test("a configuration comment doesn't apply outside its schema", async () => {
      expect(await lintValue({
        else: true,
        properties: { a: { then: true, $comment: disable }, b: { then: true } }
      })).to.eql([
        ["missing-sibling", "#/else"],
        ["missing-sibling", "#/properties/b/then"]
      ]);
    });

    test("the innermost configuration comment wins", async () => {
      expect(await lintValue({ $comment: disable, then: true, properties: { a: { $comment: enable, then: true }, b: { then: true } } })).to.eql([
        ["missing-sibling", "#/properties/a/then"]
      ]);
    });

    test("a configuration comment applies to an embedded resource", async () => {
      expect(await lintValue({ $id: "https://example.com/value", $comment: disable, $defs: { a: { $id: "embedded", then: true } } })).to.eql([]);
    });

    test("a mistake in a configuration comment is reported", async () => {
      expect(await lintValue({ $comment: "json-schema-lint-disable nope" })).to.eql([["unknown-rule", "#/$comment"]]);
    });

    test("a rule's messages are in document order", async () => {
      // The rule finds every `then` before any `else`
      expect(await lintValue({ else: true, properties: { a: { else: true } }, then: true })).to.eql([
        ["missing-sibling", "#/else"],
        ["missing-sibling", "#/properties/a/else"],
        ["missing-sibling", "#/then"]
      ]);
    });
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
      documentUri: "https://example.com/bad"
    }]);
  });

  describe("a schema with syntax errors the parser recovers from is still linted", () => {
    const trailingComma = `{ "$schema": "${v1DialectUri}", "$id": "https://example.com/comma", "then": true, }`;

    test("the syntax errors come first", async () => {
      const jsonSchema = jsonSchemaConfig({
        dialects: [v1Dialect],
        registry: new SchemaRegistry([{ schema: trailingComma, origin: "comma.schema.json" }])
      });
      const results = await lint(jsonSchema, "https://example.com/comma", { plugins: [missingSibling] });

      expect(results).toMatchObject([
        { source: "json", ruleId: "trailing-comma", severity: "error", documentUri: "https://example.com/comma", origin: "comma.schema.json" },
        { source: "json-schema-lint", ruleId: "missing-sibling", severity: "warn", documentUri: "https://example.com/comma", origin: "comma.schema.json", place: { start: { line: 1 } } }
      ]);
    });

    test("references in it are found", async () => {
      const results = await lint(jsonSchemaWith(`{ "$schema": "${v1DialectUri}", "$id": "https://example.com/comma", "$ref": "#/$defs/a", "$defs": { "a": { "$ref": "#/$defs/b" } }, }`), "https://example.com/comma", { plugins: [referenceWithoutTarget] });

      expect(results.map(({ ruleId, valueLocation }) => [ruleId, valueLocation])).to.eql([
        ["trailing-comma", undefined],
        ["reference-without-target", "https://example.com/comma#/$defs/a/$ref"]
      ]);
    });

    test("with the schema option, it's linted as both", async () => {
      const results = await lint(jsonSchemaWith(trailingComma, `{ "$schema": "${v1DialectUri}", "$id": "https://example.com/strict", "required": ["title"] }`), "https://example.com/comma", {
        schema: "https://example.com/strict",
        plugins: [missingSibling]
      });

      expect(results.map(({ ruleId }) => ruleId)).to.eql(["trailing-comma", "missing-sibling", "https://json-schema.org/keyword/required"]);
    });

    test("a syntax error it can't recover from is the only kind reported", async () => {
      const results = await lint(jsonSchemaWith(`{ "$schema": "${v1DialectUri}", "$id": "https://example.com/missing", "then": true, "type": }`), "https://example.com/missing", { plugins: [missingSibling] });

      expect(results.map(({ ruleId }) => ruleId)).to.eql(["value-expected"]);
    });

    test("a schema problem doesn't keep it from being linted", async () => {
      const results = await lint(jsonSchemaWith(`{ "$schema": "${v1DialectUri}", "$id": "https://example.com/both", "then": true, "minLength": -1, }`), "https://example.com/both", { plugins: [missingSibling] });

      expect(results.map(({ ruleId }) => ruleId)).to.eql(["trailing-comma", "https://json-schema.org/keyword/minLength", "missing-sibling"]);
    });
  });

  describe("a schema with problems is still linted", () => {
    const invalid = `{ "$schema": "${v1DialectUri}", "$id": "https://example.com/invalid", "then": true, "minLength": -1 }`;

    test("its problems come first", async () => {
      const results = await lint(jsonSchemaWith(invalid), "https://example.com/invalid", { plugins: [missingSibling] });

      expect(results.map(({ ruleId, severity }) => [ruleId, severity])).to.eql([
        ["https://json-schema.org/keyword/minLength", "error"],
        ["missing-sibling", "warn"]
      ]);
    });

    test("a schema value", async () => {
      const results = await lint(jsonSchemaWith(), { $schema: v1DialectUri, then: true, minLength: -1 }, { plugins: [missingSibling] });

      expect(results.map(({ ruleId }) => ruleId)).to.eql(["https://json-schema.org/keyword/minLength", "missing-sibling"]);
    });

    test("with the schema option, it's linted as an instance too", async () => {
      const meta = `{ "$schema": "${v1DialectUri}", "$id": "https://example.com/meta", "required": ["title"] }`;
      const results = await lint(jsonSchemaWith(invalid, meta), "https://example.com/invalid", { schema: "https://example.com/meta", plugins: [missingSibling] });

      expect(results.map(({ ruleId }) => ruleId)).to.eql([
        "https://json-schema.org/keyword/minLength",
        "missing-sibling",
        "https://json-schema.org/keyword/required"
      ]);
    });
  });

  test("a message about a property name is located at its property", async () => {
    /** @type import("unified").Plugin<[], any> */
    const reportName = () => (tree, file) => {
      const property = tree.children[0].children[0];
      file.message("name", { ancestors: [property, property.children[0]] });
    };
    const results = await lint(jsonSchemaWith(a), "https://example.com/a", { plugins: [reportName] });

    expect(results.map(({ place, valueLocation }) => [place && "start" in place ? place.end.column - place.start.column : undefined, valueLocation])).to.eql([
      [`"$schema"`.length, "https://example.com/a#/$schema"]
    ]);
  });

  describe("instances", () => {
    const person = `{
      "$schema": "${v1DialectUri}",
      "$id": "https://example.com/person",
      "type": "object",
      "properties": { "name": { "type": "string" } }
    }`;

    test("a value with the schema option", async () => {
      const results = await lint(jsonSchemaWith(person), { name: "a", nmae: "a" }, { schema: "https://example.com/person", plugins: [unknownValue] });

      expect(results).toMatchObject([{
        source: "json-schema-lint",
        ruleId: "unknown-value",
        severity: "warn",
        valueLocation: `${results[0].documentUri}#/nmae`,
        message: "The schema doesn't describe 'nmae'"
      }]);
      expect(Object.hasOwn(results[0], "place")).to.equal(false);
    });

    test("a value whose $schema isn't a dialect", async () => {
      const results = await lint(jsonSchemaWith(person), { $schema: "https://example.com/person", nmae: "a" }, { plugins: [unknownValue] });

      expect(results.map(({ ruleId, valueLocation }) => [ruleId, valueLocation?.replace(/^.*#/, "")])).to.eql([["unknown-value", "/nmae"]]);
    });

    test("a schema value with the schema option is linted as both", async () => {
      const results = await lint(jsonSchemaWith(person), { $schema: v1DialectUri, then: true }, { schema: "https://example.com/person", plugins: [missingSibling, unknownValue] });

      expect(results.map(({ ruleId, message }) => [ruleId, message])).to.eql([
        ["missing-sibling", "'then' has no effect without 'if'"],
        ["unknown-value", "The schema doesn't describe 'then'"]
      ]);
    });

    test("a schema given by URI with the schema option is linted as both, with positions", async () => {
      const results = await lint(jsonSchemaWith(person, a), "https://example.com/a", { schema: "https://example.com/person", plugins: [missingSibling, unknownValue] });

      expect(results.map(({ ruleId, place, valueLocation }) => [ruleId, place && "start" in place ? place.start.line : undefined, valueLocation])).to.eql([
        ["missing-sibling", 4, "https://example.com/a#/then"],
        ["unknown-value", 3, "https://example.com/a#/$id"],
        ["unknown-value", 4, "https://example.com/a#/then"]
      ]);
    });

    test("a schema linted as an instance is the JSON it's written as", async () => {
      const meta = `{
        "$schema": "${v1DialectUri}",
        "$id": "https://example.com/meta",
        "$defs": {
          "schema": {
            "type": "object",
            "properties": { "$schema": true, "$id": true, "$ref": { "type": "string" }, "$defs": { "additionalProperties": { "$ref": "#/$defs/schema" } } }
          }
        },
        "$ref": "#/$defs/schema"
      }`;
      const schema = `{
        "$schema": "${v1DialectUri}",
        "$id": "https://example.com/b",
        "$defs": {
          "c": { "$id": "https://example.com/c", "$ref": "b", "title": "c" }
        }
      }`;
      const results = await lint(jsonSchemaWith(meta, schema), "https://example.com/b", { schema: "https://example.com/meta", plugins: [unknownValue] });

      // An embedded resource's values are located in the document
      expect(results.map(({ message, valueLocation }) => [message, valueLocation])).to.eql([
        ["The schema doesn't describe 'title'", "https://example.com/b#/$defs/c/title"]
      ]);
    });

    test("an invalid schema is still linted as an instance", async () => {
      const results = await lint(jsonSchemaWith(person), { $schema: v1DialectUri, minLength: -1 }, { schema: "https://example.com/person", plugins: [unknownValue] });

      expect(results.map(({ source, ruleId }) => [source, ruleId])).to.eql([
        ["json-schema", "https://json-schema.org/keyword/minLength"],
        ["json-schema-lint", "unknown-value"]
      ]);
    });

    test("a value without $schema with the schema option is only an instance", async () => {
      const results = await lint(jsonSchemaWith(person), { name: "a", then: true }, { schema: "https://example.com/person", plugins: [missingSibling, unknownValue] });

      expect(results.map(({ ruleId }) => ruleId)).to.eql(["unknown-value"]);
    });

    test("an invalid instance gets its errors", async () => {
      const results = await lint(jsonSchemaWith(person), { name: 1, nmae: "a" }, { schema: "https://example.com/person", plugins: [unknownValue] });

      expect(results).toMatchObject([{
        source: "json-schema",
        ruleId: "https://json-schema.org/keyword/type",
        severity: "error",
        valueLocation: `${results[0].documentUri}#/name`
      }]);
    });

    test("an instance whose schema has problems gets them", async () => {
      const results = await lint(jsonSchemaWith(), { a: 1 }, { schema: { $schema: v1DialectUri, minLength: -1 } });

      expect(results.map(({ ruleId, severity }) => [ruleId, severity])).to.eql([["https://json-schema.org/keyword/minLength", "error"]]);
    });

    test("schema rules don't lint instances, and instance rules don't lint schemas", async () => {
      const instance = await lint(jsonSchemaWith(person), { then: true }, { schema: { $schema: v1DialectUri, properties: { then: true } }, plugins: [missingSibling, unknownValue] });
      const schema = await lint(jsonSchemaWith(a), "https://example.com/a", { plugins: [missingSibling, unknownValue] });

      expect(instance).to.eql([]);
      expect(schema.map(({ ruleId }) => ruleId)).to.eql(["missing-sibling"]);
    });

    test("the recommended preset by default", async () => {
      const results = await lint(jsonSchemaWith(person), { name: "a", nmae: "a" }, { schema: "https://example.com/person" });

      expect(results.map(({ ruleId }) => ruleId)).to.eql(["unknown-value"]);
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

      const results = await lint(jsonSchema, pathToFileURL(path).href, { plugins: [unknownValue] });

      expect(results).toMatchObject([{
        ruleId: "unknown-value",
        documentUri: pathToFileURL(path).href,
        place: { start: { line: 3, column: 3 } },
        valueLocation: `${pathToFileURL(path).href}#/nmae`
      }]);
    });

    test("a schema's duplicate property names are the parser's warnings, before the rules' messages", async () => {
      const path = join(directory, "duplicate.schema.json");
      await writeFile(path, `{\n  "$schema": "${v1DialectUri}",\n  "then": true,\n  "then": false\n}`);
      const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect], allowRetrieval: [pathToFileURL(join(directory, "/")).href] });

      const results = await lint(jsonSchema, pathToFileURL(path).href, { plugins: [missingSibling] });

      expect(results.map(({ source, ruleId, severity, place }) => [source, ruleId, severity, place && "start" in place ? place.start.line : undefined])).to.eql([
        ["json", "duplicate-property-name", "warn", 4],
        // The tree has every property, so rules see both
        ["json-schema-lint", "missing-sibling", "warn", 3],
        ["json-schema-lint", "missing-sibling", "warn", 4]
      ]);
      expect(results[0].message).to.equal("'then' is a property of this object more than once");
    });

    test.each(["comma.schema.json", "comma.json"])("a schema with a syntax error is linted: %s", async (name) => {
      const path = join(directory, name);
      await writeFile(path, `{\n  "$schema": "${v1DialectUri}",\n  "then": true,\n  "then": false,\n}`);
      const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect], allowRetrieval: [pathToFileURL(join(directory, "/")).href] });

      const results = await lint(jsonSchema, pathToFileURL(path).href, { plugins: [missingSibling] });

      expect(results.map(({ ruleId, severity }) => [ruleId, severity])).to.eql([
        ["trailing-comma", "error"],
        ["duplicate-property-name", "warn"],
        ["missing-sibling", "warn"],
        ["missing-sibling", "warn"]
      ]);
    });

    test("a schema with problems has its warnings with them", async () => {
      const path = join(directory, "duplicate-invalid.schema.json");
      await writeFile(path, `{ "$schema": "${v1DialectUri}", "minLength": 1, "minLength": -1 }`);
      const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect], allowRetrieval: [pathToFileURL(join(directory, "/")).href] });

      const results = await lint(jsonSchema, pathToFileURL(path).href, { plugins: [] });

      expect(results.map(({ ruleId, severity }) => [ruleId, severity])).to.eql([
        ["https://json-schema.org/keyword/minLength", "error"],
        ["duplicate-property-name", "warn"]
      ]);
    });

    test("an instance's duplicate property names are the parser's warnings, before the rules' messages", async () => {
      await writeFile(join(directory, "person.schema.json"), JSON.stringify({ $schema: v1DialectUri, type: "object", properties: { name: { type: "string" } } }));
      const path = join(directory, "duplicate.json");
      await writeFile(path, `{\n  "$schema": "./person.schema.json",\n  "name": "a",\n  "name": "b",\n  "nmae": "c"\n}`);
      const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect], allowRetrieval: [pathToFileURL(join(directory, "/")).href] });

      const results = await lint(jsonSchema, pathToFileURL(path).href, { plugins: [unknownValue] });

      expect(results.map(({ source, ruleId, severity, place }) => [source, ruleId, severity, place && "start" in place ? place.start.line : undefined])).to.eql([
        ["json", "duplicate-property-name", "warn", 4],
        ["json-schema-lint", "unknown-value", "warn", 5]
      ]);
      expect(results[0].message).to.equal("'name' is a property of this object more than once");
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

      expect(results).toMatchObject([{ source: "json", severity: "error", documentUri: pathToFileURL(path).href }]);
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
