import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import { lint as lintSchema } from "../../operations/lint.js";
import { jsonSchemaConfig } from "../../json-schema.js";
import { SchemaRegistry } from "../../registry/schema-registry.js";
import { draft07Dialect } from "../../dialects/draft-07/index.js";
import { draft201909Dialect } from "../../dialects/draft-2019-09/index.js";
import { draft202012Dialect } from "../../dialects/draft-2020-12/index.js";
import embeddedDialectChange from "./embedded-dialect-change.js";

const draft07 = "http://json-schema.org/draft-07/schema#";
const draft201909 = "https://json-schema.org/draft/2019-09/schema";
const draft202012 = "https://json-schema.org/draft/2020-12/schema";

describe("embedded-dialect-change", () => {
  test("an embedded resource in another dialect in 2019-09", async () => {
    const json = `{ "$schema": "${draft201909}", "$defs": { "a": { "$id": "https://example.com/a", "$schema": "${draft07}" } } }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql([
      "'$schema' changes the dialect inside a 2019-09 schema, which other implementations might not support"
    ]);
    expect(file.messages[0].ruleId).to.equal("embedded-dialect-change");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    const offset = json.lastIndexOf(`"$schema"`);
    const length = `"$schema": "${draft07}"`.length;
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: offset + 1, offset },
      end: { line: 1, column: offset + 1 + length, offset: offset + length }
    });
  });

  test("the same dialect", async () => {
    expect(await reasons(`{ "$schema": "${draft201909}", "$defs": { "a": { "$id": "https://example.com/a", "$schema": "${draft201909}" } } }`)).to.eql([]);
  });

  test("in 2020-12, which allows any dialect", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "$defs": { "a": { "$id": "https://example.com/a", "$schema": "${draft201909}" } } }`)).to.eql([]);
  });

  test("a 2019-09 resource in a 2020-12 document, changing back", async () => {
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "$defs": {
        "a": {
          "$id": "https://example.com/a",
          "$schema": "${draft201909}",
          "$defs": { "b": { "$id": "https://example.com/b", "$schema": "${draft202012}" } }
        }
      }
    }`)).to.have.length(1);
  });

  describe("custom dialects based on 2019-09 or 2020-12", () => {
    const mine201909 = "https://example.com/mine-2019-09";
    const mine202012 = "https://example.com/mine-2020-12";
    const inCode = "https://example.com/in-code";

    /** @type (uri: string, dialectUri: string) => Record<string, any> */
    const metaSchema = (uri, dialectUri) => ({
      $schema: dialectUri,
      $id: uri,
      $vocabulary: { [dialectUri.replace("/schema", "/vocab/core")]: true, [dialectUri.replace("/schema", "/vocab/validation")]: true },
      $ref: dialectUri
    });
    const registry = new SchemaRegistry([
      { schema: metaSchema(mine201909, draft201909) },
      { schema: metaSchema(mine202012, draft202012) }
    ]);
    const config = jsonSchemaConfig({
      dialects: [draft07Dialect, draft201909Dialect, draft202012Dialect, { ...draft201909Dialect, uri: inCode }]
    });

    test.each([
      [mine201909, draft07, 1],
      [mine201909, draft201909, 1],
      [draft201909, mine201909, 1],
      [mine201909, mine201909, 0],
      [inCode, draft07, 1],
      [mine202012, draft07, 0],
      [mine202012, mine201909, 0]
    ])("%s with %s in it", async (outer, inner, count) => {
      const schema = { $schema: outer, $defs: { a: { $id: "https://example.com/a", $schema: inner } } };
      const messages = await lintSchema(config, schema, { registry, plugins: [embeddedDialectChange] });
      expect(messages.map((message) => message.ruleId)).to.eql(Array(count).fill("embedded-dialect-change"));
    });
  });

  test("a $schema where a resource doesn't start is ignored, so it's misplaced-dialect's", async () => {
    expect(await reasons(`{ "$schema": "${draft201909}", "items": { "$schema": "${draft07}" } }`)).to.eql([]);
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(embeddedDialectChange)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
