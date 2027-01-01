import { describe, test, expect } from "vitest";
import { jsonSchemaConfig } from "../../json-schema.js";
import { SchemaRegistry } from "../../registry/schema-registry.js";
import { lint } from "../../operations/lint.js";
import { validator } from "../../operations/validate.js";
import { draft07Dialect } from "../../dialects/draft-07/index.js";
import { draft201909Dialect } from "../../dialects/draft-2019-09/index.js";
import { draft202012Dialect } from "../../dialects/draft-2020-12/index.js";
import unsupportedVocabulary from "./unsupported-vocabulary.js";

/**
 * @import { Json } from "@hyperjump/browser"
 * @import { JsonSchemaConfig } from "../../json-schema.d.ts"
 */

const draft07 = "http://json-schema.org/draft-07/schema#";
const draft201909 = "https://json-schema.org/draft/2019-09/schema";
const draft202012 = "https://json-schema.org/draft/2020-12/schema";
const core = "https://json-schema.org/draft/2020-12/vocab/core";
const units = "https://example.com/vocab/units";
const metaUri = "https://example.com/meta-schema";

const dialects = [draft07Dialect, draft201909Dialect, draft202012Dialect];
const config = jsonSchemaConfig({ dialects, allowRetrieval: [] });

const unitsMessage = `The dialect can't be used, because the '${units}' vocabulary isn't supported`;

describe("unsupported-vocabulary", () => {
  test("a required vocabulary that isn't supported", async () => {
    const json = `{ "$schema": "${draft202012}", "$vocabulary": { "${core}": true, "${units}": true } }`;
    const registry = new SchemaRegistry([{ schema: json, retrievalUri: metaUri }]);
    const messages = await lint(config, metaUri, { registry, plugins: [unsupportedVocabulary] });
    expect(messages.map(({ message, ruleId, severity }) => ({ message, ruleId, severity }))).to.eql([
      { message: unitsMessage, ruleId: "unsupported-vocabulary", severity: "warn" }
    ]);
    const offset = json.indexOf(`"${units}"`);
    expect(messages[0].place).toMatchObject({ start: { offset }, end: { offset: offset + `"${units}": true`.length } });
  });

  test("each one is reported", async () => {
    expect(await reasons({ $schema: draft202012, $vocabulary: { [units]: true, "https://example.com/vocab/other": true } })).to.eql([
      unitsMessage,
      "The dialect can't be used, because the 'https://example.com/vocab/other' vocabulary isn't supported"
    ]);
  });

  test("2019-09", async () => {
    expect(await reasons({ $schema: draft201909, $vocabulary: { [units]: true } })).to.eql([unitsMessage]);
  });

  test("a supported vocabulary", async () => {
    expect(await reasons({ $schema: draft202012, $vocabulary: { [core]: true } })).to.eql([]);
    const withUnits = jsonSchemaConfig({ dialects, vocabularies: { [units]: { keywords: {} } }, allowRetrieval: [] });
    expect(await reasons({ $schema: draft202012, $vocabulary: { [units]: true } }, withUnits)).to.eql([]);
  });

  test("an optional vocabulary", async () => {
    expect(await reasons({ $schema: draft202012, $vocabulary: { [units]: false } })).to.eql([]);
  });

  test("the meta-schema of a dialect in the config", async () => {
    const withDialect = jsonSchemaConfig({ dialects: [...dialects, { ...draft202012Dialect, uri: metaUri }], allowRetrieval: [] });
    const schema = { $schema: draft202012, $id: metaUri, $vocabulary: { [units]: true } };
    expect(await reasons(schema, withDialect)).to.eql([]);
    expect(await reasons(schema)).to.eql([unitsMessage]);
  });

  test("in a subschema or an embedded schema, where it doesn't define a dialect", async () => {
    expect(await reasons({ $schema: draft202012, items: { $vocabulary: { [units]: true } } })).to.eql([]);
    expect(await reasons({ $schema: draft202012, $defs: { a: { $id: metaUri, $vocabulary: { [units]: true } } } })).to.eql([]);
  });

  test("a property named $vocabulary isn't a keyword", async () => {
    expect(await reasons({ $schema: draft202012, properties: { $vocabulary: { type: "object" } } })).to.eql([]);
  });

  test("a dialect without $vocabulary", async () => {
    expect(await reasons({ $schema: draft07, $vocabulary: { [units]: true } })).to.eql([]);
  });

  test("what it reports can still be validated with", async () => {
    const isValid = await validator(config, { $schema: draft202012, $vocabulary: { [units]: true }, type: "object" });
    expect(isValid({})).to.equal(true);
    expect(isValid(42)).to.equal(false);
  });
});

/** @type (schema: Json, jsonSchema?: JsonSchemaConfig) => Promise<string[]> */
const reasons = async (schema, jsonSchema = config) => {
  const messages = await lint(jsonSchema, schema, { plugins: [unsupportedVocabulary] });
  return messages.map(({ message }) => message);
};
