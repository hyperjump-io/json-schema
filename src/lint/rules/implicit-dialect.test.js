import { describe, test, expect } from "vitest";
import { unified } from "unified";
import { VFile } from "vfile";
import { fetcher, rejsonParse, Hyperjump } from "@hyperjump/browser";
import { jsonSchemaConfig } from "../../json-schema.js";
import { SchemaRegistry } from "../../registry/schema-registry.js";
import { jsonSchemaResolve } from "../../schema/resolve.js";
import { draft07Dialect } from "../../dialects/draft-07/index.js";
import { draft202012Dialect } from "../../dialects/draft-2020-12/index.js";
import { linter } from "../test-linter.js";
import implicitDialect from "./implicit-dialect.js";
import { lint as lintSchema } from "../../operations/lint.js";

const draft07 = "http://json-schema.org/draft-07/schema";
const draft202012 = "https://json-schema.org/draft/2020-12/schema";

describe("implicit-dialect", () => {
  test("a dialect from how it was loaded", async () => {
    const file = await lint(`{ "type": "string" }`, { dialectUri: draft202012 });
    expect(file.messages.map((message) => message.reason)).to.eql([
      `The schema doesn't have '$schema', so it's '${draft202012}' only because of how it was loaded`
    ]);
    expect(file.messages[0].ruleId).to.equal("implicit-dialect");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: 1, offset: 0 },
      end: { line: 1, column: 21, offset: 20 }
    });
  });

  test("a dialect from the dialectUri option", async () => {
    const file = await lint(`{ "type": "string" }`, { dialectUri: draft07 });
    expect(file.messages.map((message) => message.reason)).to.eql([
      `The schema doesn't have '$schema', so it's '${draft07}#' only because of how it was loaded`
    ]);
  });

  test("with $schema", async () => {
    const file = await lint(`{ "$schema": "${draft07}#", "type": "string" }`, { dialectUri: draft202012 });
    expect(file.messages).to.eql([]);
  });

  test("a draft-07 reference", async () => {
    const file = await lint(`{ "$ref": "https://example.com/a" }`, { dialectUri: draft07 });
    expect(file.messages.map((message) => message.reason)).to.eql([`The schema doesn't have '$schema', so it's '${draft07}#' only because of how it was loaded`]);
  });

  test("$schema next to a draft-07 $ref, which other implementations might ignore", async () => {
    const json = `{ "$schema": "${draft07}#", "$ref": "https://example.com/a" }`;
    const file = await lint(json, {});
    expect(file.messages.map((message) => message.reason)).to.eql(["'$schema' might be ignored, because it's next to '$ref'"]);
    const { start, end } = /** @type any */ (file.messages[0].place);
    expect(json.slice(start.offset, end.offset)).to.equal(`"$schema": "${draft07}#"`);
  });

  test("$schema next to a $ref in allOf, or in a later dialect", async () => {
    const wrapped = await lint(`{ "$schema": "${draft07}#", "allOf": [{ "$ref": "https://example.com/a" }] }`, {});
    expect(wrapped.messages).to.eql([]);
    const later = await lint(`{ "$schema": "${draft202012}", "$ref": "https://example.com/a" }`, {});
    expect(later.messages).to.eql([]);
  });

  test("an embedded resource without $schema", async () => {
    const file = await lint(`{
      "$schema": "${draft202012}",
      "$defs": {
        "foo": { "$id": "https://example.com/foo" }
      }
    }`, {});
    expect(file.messages).to.eql([]);
  });

  test("a boolean schema", async () => {
    const file = await lint(`true`, { dialectUri: draft202012 });
    expect(file.messages).to.eql([]);
  });

  test("no dialect is the resolver's error", async () => {
    const file = await lint(`{ "type": "string" }`, {});
    expect(file.messages.map((message) => message.ruleId)).to.eql(["missing-dialect"]);
  });

  test("the CLI has no default dialect", async () => {
    const file = new VFile({ path: "/schemas/a.schema.json", value: `{ "type": "string" }` });
    await linter()
      .use(implicitDialect)
      .process(file);
    expect(file.messages.map((message) => message.ruleId)).to.eql(["missing-dialect"]);
  });

  // The CLI never reports it, so these are how it's used
  describe("linting from code", () => {
    test("a registry entry's dialectUri", async () => {
      const jsonSchema = jsonSchemaConfig({
        dialects: [draft202012Dialect],
        registry: new SchemaRegistry([{
          schema: `{ "type": "string" }`,
          retrievalUri: "https://example.com/a",
          dialectUri: draft202012
        }])
      });
      const results = await lintSchema(jsonSchema, "https://example.com/a", { plugins: [implicitDialect] });

      expect(results.map((result) => result.ruleId)).to.eql(["implicit-dialect"]);
    });

    test("a dialect from defaultDialects", async () => {
      const jsonSchema = jsonSchemaConfig({
        dialects: [draft202012Dialect],
        defaultDialects: { "https://example.com/": draft202012 },
        stack: fetcher(() => new Response(`{ "type": "string" }`, { headers: { "content-type": "application/schema+json" } })),
        allowRetrieval: ["https://example.com/"]
      });
      const results = await lintSchema(jsonSchema, "https://example.com/a", { plugins: [implicitDialect] });

      expect(results.map((result) => result.ruleId)).to.eql(["implicit-dialect"]);
    });
  });
});

/** @type (json: string, options: { dialectUri?: string }) => Promise<VFile> */
const lint = async (json, { dialectUri }) => {
  const jsonSchema = jsonSchemaConfig({
    dialects: [draft07Dialect, draft202012Dialect]
  });

  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  const processor = unified()
    .use(rejsonParse)
    .use(jsonSchemaResolve, { session: new Hyperjump(jsonSchema), dialectUri })
    .use(implicitDialect);
  await processor.run(processor.parse(file), file);
  return file;
};
