import { describe, test, expect } from "vitest";
import { unified } from "unified";
import { VFile } from "vfile";
import { fromJson, jsonPointerGet, Hyperjump } from "@hyperjump/browser";
import { linter } from "../test-linter.js";
import { lint as lintSchema } from "../../operations/lint.js";
import { jsonSchemaConfig } from "../../json-schema.js";
import { resolveSchemaAt } from "../../schema/resolve.js";
import { toId, noUrl } from "../../identifiers.js";
import { draft07Dialect } from "../../dialects/draft-07/index.js";
import { draft202012Dialect } from "../../dialects/draft-2020-12/index.js";
import { otherReferences } from "../../schema/test-other-references.js";
import misplacedDialect from "./misplaced-dialect.js";

/**
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 */

const draft04 = "http://json-schema.org/draft-04/schema#";
const draft07 = "http://json-schema.org/draft-07/schema#";
const draft202012 = "https://json-schema.org/draft/2020-12/schema";

describe("misplaced-dialect", () => {
  test("$schema in a subschema", async () => {
    const json = `{ "$schema": "${draft202012}", "properties": { "foo": { "$schema": "${draft07}", "type": "string" } } }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql(["'$schema' is ignored, because the schema it's in doesn't have '$id'"]);
    expect(file.messages[0].ruleId).to.equal("misplaced-dialect");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    const offset = json.lastIndexOf(`"$schema"`);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: offset + 1, offset },
      end: { line: 1, column: offset + 1 + `"$schema": "${draft07}"`.length, offset: offset + `"$schema": "${draft07}"`.length }
    });
  });

  test("$schema naming the same dialect in a subschema", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "items": { "$schema": "${draft202012}" } }`)).to.have.length(1);
  });

  test("draft-04 through draft-07 only allow it at the document's root", async () => {
    expect(await reasons(`{ "$schema": "${draft07}", "definitions": { "a": { "$schema": "${draft07}" } } }`)).to.eql([
      "'$schema' is ignored, because it isn't at the root of the document"
    ]);
    expect(await reasons(`{ "$schema": "${draft04}", "properties": { "a": { "$schema": "${draft04}" } } }`)).to.eql([
      "'$schema' is ignored, because it isn't at the root of the document"
    ]);
  });

  test("draft-07 at the root of an embedded resource, which this implementation uses", async () => {
    expect(await reasons(`{
      "$schema": "${draft07}",
      "definitions": { "a": { "$id": "https://example.com/a", "$schema": "${draft202012}" } }
    }`)).to.eql([
      "'$schema' might be ignored, because it isn't at the root of the document"
    ]);
  });

  test("draft-07 next to $ref, where it decides what $ref means", async () => {
    expect(await reasons(`{ "$schema": "${draft07}", "items": { "$schema": "${draft07}", "$ref": "#" } }`)).to.eql([
      "'$schema' might be ignored, because it isn't at the root of the document"
    ]);
  });

  test("a custom dialect based on draft-07 or 2020-12", async () => {
    const mine07 = "https://example.com/mine-07";
    const mine202012 = "https://example.com/mine-2020-12";
    const config = jsonSchemaConfig({
      dialects: [draft07Dialect, draft202012Dialect, { ...draft07Dialect, uri: mine07 }, { ...draft202012Dialect, uri: mine202012 }]
    });
    /** @type (outer: string, schema: Record<string, any>) => Promise<string[]> */
    const reasonsIn = async (outer, schema) => {
      const messages = await lintSchema(config, { $schema: outer, properties: { a: schema } }, { plugins: [misplacedDialect] });
      return messages.map(({ message }) => message);
    };

    const embedded = { $id: "https://example.com/a", $schema: draft202012 };
    expect(await reasonsIn(mine07, { $schema: draft202012 })).to.eql(["'$schema' is ignored, because it isn't at the root of the document"]);
    expect(await reasonsIn(mine07, embedded)).to.eql(["'$schema' might be ignored, because it isn't at the root of the document"]);
    expect(await reasonsIn(mine202012, { $schema: draft07 })).to.eql(["'$schema' is ignored, because the schema it's in doesn't have '$id'"]);
    expect(await reasonsIn(mine202012, embedded)).to.eql([]);
  });

  test("the dialect of the schema it's in decides, not the one it names", async () => {
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "$defs": { "a": { "$id": "https://example.com/a", "$schema": "${draft07}" } }
    }`)).to.eql([]);
  });

  test("at the root", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "type": "string" }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft07}", "type": "string" }`)).to.eql([]);
  });

  test("at the root of an embedded resource in 2020-12", async () => {
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "$defs": { "a": { "$id": "https://example.com/a", "$schema": "${draft202012}" } }
    }`)).to.eql([]);
  });

  test("what's next to a root $ref isn't a schema, so its $schema isn't a keyword", async () => {
    expect(await reasons(`{
      "$schema": "${draft07}",
      "$ref": "#/definitions/a",
      "definitions": { "a": { "properties": { "b": { "$schema": "${draft07}" } } } }
    }`)).to.eql([]);
  });

  test("a property named $schema isn't a keyword", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "properties": { "$schema": { "type": "string" } } }`)).to.eql([]);
  });

  describe("a schema that no schema is around, like a Schema Object", () => {
    test("is in the dialect it was read in, unless it starts a resource", async () => {
      expect(await reasonsAt({
        ignored: { $schema: draft07, type: "string" },
        resource: { $id: "https://example.com/a", $schema: draft07, type: "string" }
      }, draft202012)).to.eql([
        "'$schema' is ignored, because the schema it's in doesn't have '$id'"
      ]);
    });

    test("read in draft-04 through draft-07", async () => {
      expect(await reasonsAt({
        ignored: { $schema: draft07, type: "string" },
        resource: { $id: "https://example.com/a", $schema: draft07, type: "string" }
      }, draft07)).to.eql([
        "'$schema' is ignored, because it isn't at the root of the document"
      ]);
    });

    test("in a subschema", async () => {
      expect(await reasonsAt({ a: { items: { $schema: draft202012 } } }, draft202012)).to.eql([
        "'$schema' is ignored, because the schema it's in doesn't have '$id'"
      ]);
    });
  });

  test("$schema next to a reference that isn't to a schema isn't a dialect", async () => {
    const file = new VFile({
      path: "/schemas/a.schema.json",
      value: `{
        "$schema": "http://json-schema.org/draft-07/schema#",
        "properties": {
          "a": { "x-uses": { "$ref": "#/x-things/a", "$schema": "http://json-schema.org/draft-07/schema#" } }
        }
      }`
    });
    await linter()
      .use(otherReferences)
      .use(misplacedDialect)
      .process(file);
    expect(file.messages).to.eql([]);
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(misplacedDialect)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);

/**
 * Resolves each property of a document that isn't a schema as a schema in
 * the dialect, as a resolver for a document like OpenAPI does, and lints it
 *
 * @type (schemas: Record<string, unknown>, dialectUri: string) => Promise<string[]>
 */
const reasonsAt = async (schemas, dialectUri) => {
  const uri = "https://example.com/document";
  const { document: tree } = fromJson(JSON.stringify(schemas), noUrl);
  /** @type JsonSchemaDocumentNode */
  const document = {
    type: "json-schema-document",
    status: tree.status,
    children: /** @type any */ (tree.children),
    comments: tree.comments,
    uri: toId(uri),
    url: uri,
    anchors: {},
    dynamicAnchors: {},
    embedded: {}
  };
  document.embedded[document.uri] = document;

  const session = new Hyperjump(jsonSchemaConfig({ dialects: [draft202012Dialect, draft07Dialect] }));
  for (const name of Object.keys(schemas)) {
    const pointer = `/${name}`;
    const node = jsonPointerGet(pointer, /** @type any */ (document.children[0]));
    const resolved = await resolveSchemaAt(node, { session, document, pointer, dialectUri, uri });
    expect(resolved.messages).to.eql([]);
  }

  const file = new VFile({ path: "/document.json" });
  file.data.jsonSchemaSession = session;
  await unified()
    .use(misplacedDialect)
    .run(document, file);
  return file.messages.map((message) => message.reason);
};
