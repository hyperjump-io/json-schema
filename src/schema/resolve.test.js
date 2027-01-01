import { toId } from "../identifiers.js";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { cwd } from "node:process";
import { pathToFileURL } from "node:url";
import { describe, test, beforeEach, beforeAll, afterAll, expect } from "vitest";
import { unified } from "unified";
import { VFile } from "vfile";
import { fetcher, fromJson, jrefLocation, jrefSelect, jsonPointerGet, nodeTransport, rejsonParse, Hyperjump } from "@hyperjump/browser";
import { jsonSchemaConfig, SchemaError, extendDialect } from "../json-schema.js";
import { jsonSchemaResolve, resolveSchema, resolveSchemaAt } from "./resolve.js";
import idKeyword from "../keywords/id.js";
import anchorKeyword from "../keywords/anchor.js";
import dynamicAnchorKeyword from "../keywords/dynamicAnchor.js";
import legacyIdKeyword from "../keywords/draft-07/id.js";
import legacyRefKeyword from "../keywords/draft-07/ref.js";
import definitionsKeyword from "../keywords/definitions.js";
import recursiveAnchorKeyword from "../keywords/draft-2019-09/recursiveAnchor.js";
import vocabularyKeyword from "../keywords/vocabulary.js";
import { noUrl } from "../identifiers.js";
import { browse } from "../session.js";
import { definitionsOf } from "../definition-of.js";

/**
 * @import { JsonParseStatus } from "@hyperjump/browser"
 * @import { JsonSchemaConfig, JsonSchemaConfigOptions } from "../json-schema.d.ts"
 * @import { DialectConfig, DialectExtension } from "../dialect.d.ts"
 * @import { Keyword } from "../keyword.d.ts"
 * @import { JsonSchemaResolveOptions } from "./resolve.d.ts"
 * @import { FollowedNode, Target } from "@hyperjump/browser"
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode, JsonSchemaReferenceNode, JsonSchemaTolerantNode } from "./schema-ast.d.ts"
 * @import { JsonErrorNode } from "@hyperjump/browser"
 */

const dialectUri = "https://example.com/dialect";
const legacyDialectUri = "https://example.com/legacy";
const strictDialectUri = "https://example.com/strict";
const baseUri = "https://example.com/schema";

describe("resolveSchema", () => {
  test("problems are returned as data, and the tree becomes the schema AST", async () => {
    const { document: tree } = fromJson(JSON.stringify({ $schema: dialectUri, $id: "#not-absolute" }), noUrl);
    const { document, messages } = await resolveSchema(tree, { session: new Hyperjump(testJsonSchema()), uri: baseUri });

    expect(document.type).to.equal("json-schema-document");
    expect(document.uri).to.equal(baseUri);
    expect(messages.map(({ ruleId, severity, documentUri }) => [ruleId, severity, documentUri])).to.eql([[idKeyword.uri, "error", baseUri]]);
  });

  test("messages about keywords that turn out to be ignored are dropped", async () => {
    // `$schema` that isn't where a resource starts is ignored, and the
    // schema is read again with its parent's dialect
    const { document: tree } = fromJson(JSON.stringify({ $schema: dialectUri, properties: { a: { $schema: strictDialectUri, foo: 1 } } }), noUrl);
    const { messages } = await resolveSchema(tree, { session: new Hyperjump(testJsonSchema()), uri: baseUri });

    expect(messages).to.eql([]);
  });

  test("a document that's only a reference has a dialect", async () => {
    const { document: tree } = fromJson(JSON.stringify({ $schema: legacyDialectUri, $ref: "#/definitions/a" }), noUrl);
    const { document } = await resolveSchema(tree, { session: new Hyperjump(testJsonSchema()), uri: baseUri });

    expect(document.children[0]?.type).to.equal("jref-reference");
    expect(document.dialectUri).to.equal(legacyDialectUri);
  });
});

describe("resolveSchemaAt", () => {
  // A document that isn't a schema at its root, made the way a resolver for
  // another kind of document, like OpenAPI, makes it

  test("the node is a schema in the given dialect, located by its pointer", async () => {
    const { document, at } = documentOf({ schemas: { a: { type: "string", properties: { b: true } } } });
    const { messages } = await resolveSchemaAt(at("/schemas/a"), { session: new Hyperjump(testJsonSchema()), document, pointer: "/schemas/a", dialectUri, uri: baseUri });

    expect(messages).to.eql([]);
    expect(at("/schemas/a").type).to.equal("json-schema");
    expect(at("/schemas/a").dialectUri).to.equal(dialectUri);
    expect(at("/schemas/a").location).to.equal(`${baseUri}#/schemas/a`);
    expect(at("/schemas/a/properties/b").location).to.equal(`${baseUri}#/schemas/a/properties/b`);
    expect(document.dialectUri).to.equal(undefined);
  });

  test("$schema next to $id starts a resource in its dialect, in the document's embedded", async () => {
    const { document, at } = documentOf({ schemas: { a: { $id: "/a", $schema: legacyDialectUri, definitions: { b: {} } } } });
    const { messages } = await resolveSchemaAt(at("/schemas/a"), { session: new Hyperjump(testJsonSchema()), document, pointer: "/schemas/a", dialectUri, uri: baseUri });

    expect(messages).to.eql([]);
    expect(Object.keys(document.embedded)).to.eql([baseUri, "https://example.com/a"]);
    expect(document.embedded["https://example.com/a"].dialectUri).to.equal(legacyDialectUri);
    expect(at("/schemas/a").location).to.equal("https://example.com/a#");
    expect(at("/schemas/a/definitions/b").dialectUri).to.equal(legacyDialectUri);
  });

  test("$schema without $id is ignored, because a resource doesn't start there", async () => {
    const { document, at } = documentOf({ schemas: { a: { $schema: legacyDialectUri, definitions: {} } } });
    const { messages } = await resolveSchemaAt(at("/schemas/a"), { session: new Hyperjump(testJsonSchema()), document, pointer: "/schemas/a", dialectUri, uri: baseUri });

    // `misplaced-dialect` reports it
    expect(messages).to.eql([]);
    expect(at("/schemas/a").dialectUri).to.equal(dialectUri);
    expect(keywordNode(at("/schemas/a"), "definitions").keywordUri).to.equal("https://json-schema.org/keyword/unknown#definitions");
  });

  test("schemas resolved in the same document share its resources", async () => {
    const { document, at } = documentOf({ schemas: { a: { $id: "/a" }, b: { $id: "/a" } } });
    const session = new Hyperjump(testJsonSchema());
    const { messages: first } = await resolveSchemaAt(at("/schemas/a"), { session, document, pointer: "/schemas/a", dialectUri, uri: baseUri });
    const { messages: second } = await resolveSchemaAt(at("/schemas/b"), { session, document, pointer: "/schemas/b", dialectUri, uri: baseUri });

    expect(first).to.eql([]);
    expect(second.map(({ ruleId }) => ruleId)).to.eql(["duplicate-id"]);
  });

  test("problems are reported with the URI the document was retrieved from", async () => {
    const { document, at } = documentOf({ schemas: { a: { $id: "#not-absolute" } } });
    const retrievalUri = "https://example.com/retrieved";
    const { messages } = await resolveSchemaAt(at("/schemas/a"), { session: new Hyperjump(testJsonSchema()), document, pointer: "/schemas/a", dialectUri, uri: retrievalUri });

    expect(messages.map(({ ruleId, severity, documentUri }) => [ruleId, severity, documentUri])).to.eql([[idKeyword.uri, "error", retrievalUri]]);
  });

  test("a dialect that can't be retrieved is reported, and the node is data", async () => {
    const { document, at } = documentOf({ schemas: { a: { type: "string" } } });
    const { messages } = await resolveSchemaAt(at("/schemas/a"), { session: new Hyperjump(testJsonSchema()), document, pointer: "/schemas/a", dialectUri: "test:/does-not-exist", uri: baseUri });

    expect(messages.map(({ ruleId }) => ruleId)).to.eql(["unknown-dialect"]);
    expect(at("/schemas/a").type).to.equal("json");
    expect(at("/schemas/a").location).to.equal(`${baseUri}#/schemas/a`);
  });

  test("a $ref that replaces the whole object is a reference, whose one child is the object, in its place", async () => {
    const { document, at } = documentOf({ schemas: { a: { $ref: "#/schemas/b", definitions: { c: {} } } } });
    const original = at("/schemas/a");
    const { node, messages } = await resolveSchemaAt(original, { session: new Hyperjump(testJsonSchema()), document, pointer: "/schemas/a", dialectUri: legacyDialectUri, uri: baseUri });

    expect(messages).to.eql([]);
    expect(node).to.include({ type: "jref-reference", href: `${baseUri}#/schemas/b`, location: `${baseUri}#/schemas/a` });
    expect(node).not.to.have.property("jsonType");
    expect(/** @type {{ children: unknown[] }} */ (node).children).to.eql([original]);
    expect(original.type).to.equal("json");
    expect(keywordNode(original, "definitions").children[1].children[0].children[1]).to.include({ type: "json" });
  });

  test("a node that isn't a schema", async () => {
    const { document, at } = documentOf({ schemas: { a: 42 } });
    const { messages } = await resolveSchemaAt(at("/schemas/a"), { session: new Hyperjump(testJsonSchema()), document, pointer: "/schemas/a", dialectUri, uri: baseUri });

    expect(messages.map(({ ruleId }) => ruleId)).to.eql(["invalid-schema"]);
    expect(at("/schemas/a").type).to.equal("json-schema");
  });
});

describe("jsonSchemaResolve", () => {
  /** @type JsonSchemaConfig */
  let jsonSchema;

  beforeEach(() => {
    jsonSchema = testJsonSchema();
    served.clear();
  });

  describe("annotations", () => {
    test("schemas and keywords", async () => {
      const { root, file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "type": "object",
        "properties": {
          "foo": { "type": "string" },
          "bar": true
        },
        "allOf": [{ "type": "number" }],
        "const": { "type": "not a schema" }
      }`);

      expect(file.messages).to.eql([]);
      expect(root).to.include({ type: "json-schema", dialectUri: dialectUri });
      expect(keywordNode(root, "$schema").keywordUri).to.equal("https://json-schema.org/keyword/schema");
      expect(keywordNode(root, "type").keywordUri).to.equal("https://example.com/keyword/type");
      expect(keywordNode(root, "properties").keywordUri).to.equal("https://example.com/keyword/properties");

      expect(at("/properties", root).type).to.equal("json");
      expect(at("/properties/foo", root)).to.include({ type: "json-schema", dialectUri: dialectUri });
      expect(at("/properties/bar", root)).to.include({ type: "json-schema", jsonType: "boolean" });
      expect(at("/allOf", root).type).to.equal("json");
      expect(at("/allOf/0", root).type).to.equal("json-schema");

      const constValue = at("/const", root);
      expect(constValue.type).to.equal("json");
      expect(keywordNode(constValue, "type").keywordUri).to.equal(undefined);
    });

    test("the session is on the file for lint rules", async () => {
      const session = new Hyperjump(jsonSchema);
      const { file } = await resolve(jsonSchema, `{ "$schema": "${dialectUri}" }`, { session });

      expect(file.data.jsonSchemaSession).to.equal(session);
    });

    test("unknown keywords", async () => {
      const { root, file } = await resolve(jsonSchema, `{ "$schema": "${dialectUri}", "foo": { "type": "string" } }`);

      expect(file.messages).to.eql([]);
      expect(keywordNode(root, "foo").keywordUri).to.equal("https://json-schema.org/keyword/unknown#foo");
      expect(at("/foo", root).type).to.equal("json");
    });

    test("an unknown keyword with a name every object inherits", async () => {
      const { root, file } = await resolve(jsonSchema, `{ "$schema": "${dialectUri}", "constructor": 1, "toString": 2, "__proto__": 3 }`);

      expect(file.messages).to.eql([]);
      expect(keywordNode(root, "constructor").keywordUri).to.equal("https://json-schema.org/keyword/unknown#constructor");
      expect(keywordNode(root, "toString").keywordUri).to.equal("https://json-schema.org/keyword/unknown#toString");
      expect(keywordNode(root, "__proto__").keywordUri).to.equal("https://json-schema.org/keyword/unknown#__proto__");
    });

    test("$schema is a keyword in every dialect", async () => {
      const jsonSchema = testJsonSchema({ dialects: [{ uri: "https://example.com/minimal", keywords: {}, unknownKeywords: "error" }] });
      const { root, file } = await resolve(jsonSchema, `{ "$schema": "https://example.com/minimal" }`);

      expect(file.messages).to.eql([]);
      expect(root).to.include({ type: "json-schema", dialectUri: "https://example.com/minimal" });
      expect(keywordNode(root, "$schema").keywordUri).to.equal("https://json-schema.org/keyword/schema");
    });

    test("unknown keywords use the unknown keyword's definition", async () => {
      const jsonSchema = testJsonSchema({ keywords: [{ uri: "https://json-schema.org/keyword/unknown", shape: "schema" }] });
      const { root } = await resolve(jsonSchema, `{ "$schema": "${dialectUri}", "foo": { "type": "string" } }`);

      expect(keywordNode(root, "foo").keywordUri).to.equal("https://json-schema.org/keyword/unknown#foo");
      expect(at("/foo", root).type).to.equal("json-schema");
    });

    test("an unknown keyword in a dialect that doesn't allow them", async () => {
      const { root, file } = await resolve(jsonSchema, `{ "$schema": "${strictDialectUri}", "foo": 42 }`);

      expect(ruleIds(file)).to.eql(["unknown-keyword"]);
      expect(file.messages[0].place).to.eql(keywordNode(root, "foo").position);
      expect(keywordNode(root, "foo").keywordUri).to.equal("https://json-schema.org/keyword/unknown#foo");
    });

    test("an unknown keyword that's close to a keyword suggests it", async () => {
      const { file } = await resolve(jsonSchema, `{ "$schema": "${strictDialectUri}", "tpye": "string" }`);

      expect(file.messages.map(({ reason }) => reason)).to.eql([`'tpye' isn't a keyword in the '${strictDialectUri}' dialect. Did you mean 'type'?`]);
    });

    test("an unknown keyword that isn't close to a keyword doesn't suggest one", async () => {
      const { file } = await resolve(jsonSchema, `{ "$schema": "${strictDialectUri}", "foo": 42 }`);

      expect(file.messages.map(({ reason }) => reason)).to.eql([`'foo' isn't a keyword in the '${strictDialectUri}' dialect`]);
    });

    test("x- keywords are allowed in a dialect that doesn't allow unknown keywords", async () => {
      const { root, file } = await resolve(jsonSchema, `{ "$schema": "${strictDialectUri}", "x-foo": 42 }`);

      expect(file.messages).to.eql([]);
      expect(keywordNode(root, "x-foo").keywordUri).to.equal("https://json-schema.org/keyword/unknown#x-foo");
    });

    test("a misplaced $schema doesn't report keywords twice", async () => {
      const jsonSchema = testJsonSchema({ dialects: [{ uri: "https://example.com/strict2", keywords: {}, unknownKeywords: "error" }] });
      const { file } = await resolve(jsonSchema, `{
        "$schema": "${strictDialectUri}",
        "$defs": {
          "foo": { "$schema": "https://example.com/strict2", "bar": 42 }
        }
      }`);

      expect(ruleIds(file)).to.eql(["unknown-keyword"]);
    });

    test("a keyword in the dialect that isn't supported", async () => {
      // A dialect in the config can't name a keyword that isn't defined, but
      // one a meta-schema defines can
      const jsonSchema = testJsonSchema({
        extension: {
          keywords: {
            defineUnsupported: {
              uri: "https://example.com/keyword/define-unsupported",
              shape: "data",
              resolve: (_valueNode, context) => {
                context.defineDialect({ keywords: { notSupported: "https://example.com/keyword/not-supported" }, unknownKeywords: "annotation" });
              }
            }
          }
        }
      });
      const metaSchemaUri = serve("unsupported", { $schema: dialectUri, defineUnsupported: true });
      const { root, file } = await resolve(jsonSchema, `{ "$schema": "${metaSchemaUri}", "notSupported": {} }`);

      expect(ruleIds(file)).to.eql(["unsupported-keyword"]);
      expect(keywordNode(root, "notSupported").keywordUri).to.equal("https://example.com/keyword/not-supported");
      expect(at("/notSupported", root).type).to.equal("json");
    });

    test("the first shape alternative that matches", async () => {
      const { root } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "properties": {
          "single": { "items": { "type": "string" } },
          "tuple": { "items": [{ "type": "string" }] },
          "neither": { "items": 42 }
        }
      }`);

      expect(at("/properties/single/items", root).type).to.equal("json-schema");
      expect(at("/properties/tuple/items", root).type).to.equal("json");
      expect(at("/properties/tuple/items/0", root).type).to.equal("json-schema");
      expect(at("/properties/neither/items", root).type).to.equal("json");
    });

    test("a reference has the URI it resolves to, against the resource it's in", async () => {
      const { root, file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$ref": "#/$defs/a",
        "$defs": {
          "a": { "$id": "/other/", "$ref": "b.json" }
        }
      }`);

      expect(file.messages).to.eql([]);
      expect(at("/$ref", root)).to.include({ type: "jref-reference", href: "https://example.com/schema#/$defs/a" });
      expect(at("/$ref", root).children[0]).to.include({ type: "json", jsonType: "string", value: "#/$defs/a" });
      expect(at("/$defs/a/$ref", root)).to.include({ type: "jref-reference", href: "https://example.com/other/b.json" });
    });

    test("a reference that isn't a URI reference is placed on what's wrong with it, unless it has escapes", async () => {
      const { file } = await resolve(jsonSchema, `{ "$schema": "${dialectUri}", "$defs": { "a": { "$ref": "a b" }, "b": { "$ref": "a\\u0020b" } } }`);

      const [plain, escaped] = file.messages.map(({ place }) => /** @type import("unist").Position */ (place));
      expect(plain.end.column - plain.start.column).to.equal(1);
      expect(escaped.end.column - escaped.start.column).to.equal(`"a\\u0020b"`.length);
    });

    test("a value that isn't a URI reference where its shape expects one is reported and has no URI", async () => {
      const { root, file } = await resolve(jsonSchema, `{ "$schema": "${dialectUri}", "$ref": "a b", "allOf": [{ "$ref": 1 }] }`);

      expect(file.messages.map(({ reason, ruleId }) => [reason, ruleId])).to.eql([
        ["'a b' isn't a valid URI reference: \" \" isn't allowed in a path, at 1", "https://example.com/keyword/ref"],
        ["Expected a URI reference", "https://example.com/keyword/ref"]
      ]);
      expect(at("/$ref", root).href).to.equal(undefined);
      expect(at("/allOf/0/$ref", root).href).to.equal(undefined);
    });

    test("a reference written as a file: URI is reported and has no URI", async () => {
      const { root, file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$ref": "FILE:///folder/a.schema.json"
      }`, { uri: "file:///folder/schema.json" });

      expect(file.messages.map(({ reason, ruleId }) => [reason, ruleId])).to.eql([
        ["The reference to 'FILE:///folder/a.schema.json' is a 'file:' URI, which only finds the file on this machine. Use a reference relative to the schema.", "file-uri-not-allowed"]
      ]);
      expect(at("/$ref", root).href).to.equal(undefined);
    });

    test("a relative reference in a file resolves to a file", async () => {
      const { root, file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$ref": "a.schema.json"
      }`, { uri: "file:///folder/schema.json" });

      expect(file.messages).to.eql([]);
      expect(at("/$ref", root).href).to.equal("file:///folder/a.schema.json");
    });

    test("a schema a keyword doesn't apply is resolved like any schema", async () => {
      const { document, root, file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "contentSchema": { "$id": "/content", "type": "string" }
      }`);

      expect(file.messages).to.eql([]);
      expect(at("/contentSchema", root).type).to.equal("json-schema");
      expect(Object.keys(document.embedded)).to.include("https://example.com/content");
    });

    test("every problem is an error, and the rest of the document is still resolved", async () => {
      const { root, file } = await resolve(jsonSchema, `{ "$schema": "${dialectUri}", "properties": [], "allOf": [1] }`);

      expect(file.messages.map(({ ruleId, fatal }) => [ruleId, fatal])).to.eql([
        ["https://example.com/keyword/properties", true],
        ["invalid-schema", true]
      ]);
      expect(root.type).to.equal("json-schema");
    });

    test("a map or array of the wrong type is reported and is data", async () => {
      const { root, file } = await resolve(jsonSchema, `{ "$schema": "${dialectUri}", "properties": [{}], "allOf": {} }`);

      expect(file.messages.map(({ reason, ruleId }) => [reason, ruleId])).to.eql([
        ["Expected an object", "https://example.com/keyword/properties"],
        ["Expected an array", "https://example.com/keyword/allOf"]
      ]);
      expect(at("/properties/0", root).type).to.equal("json");
    });

    test("a value that isn't a schema where its shape expects one is an invalid schema", async () => {
      const { root, file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "properties": { "foo": 1 },
        "allOf": ["nope"],
        "items": [null]
      }`);

      expect(ruleIds(file)).to.eql(["invalid-schema", "invalid-schema", "invalid-schema"]);
      expect(at("/properties/foo", root)).to.include({ type: "json-schema", dialectUri: dialectUri, location: `${baseUri}#/properties/foo` });
      expect(at("/allOf/0", root)).to.include({ type: "json-schema", dialectUri: dialectUri });
      expect(at("/items/0", root)).to.include({ type: "json-schema", dialectUri: dialectUri });
    });

    test("a value that doesn't match any shape alternative is reported and is data", async () => {
      const { root, file } = await resolve(jsonSchema, `{ "$schema": "${dialectUri}", "items": 42 }`);

      expect(file.messages.map(({ reason, ruleId }) => [reason, ruleId])).to.eql([
        ["Expected a schema or an array", "https://example.com/keyword/items"]
      ]);
      expect(at("/items", root).type).to.equal("json");
    });

    test("a data alternative leaves a value that doesn't match the others to the keyword", async () => {
      const jsonSchema = testJsonSchema({ extension: { keywords: { pattern: { uri: "https://example.com/keyword/pattern", shape: { array: ["schema", "data"] } } } } });
      const { root, file } = await resolve(jsonSchema, `{ "$schema": "${dialectUri}", "pattern": [{}, "*", 42] }`);

      expect(file.messages).to.eql([]);
      expect(at("/pattern/0", root).type).to.equal("json-schema");
      expect(at("/pattern/1", root).type).to.equal("json");
      expect(at("/pattern/2", root).type).to.equal("json");
    });

    test("a document root that isn't a schema", async () => {
      const { root, file } = await resolve(jsonSchema, `[{ "$schema": "${dialectUri}" }]`);

      expect(ruleIds(file)).to.eql(["invalid-schema"]);
      expect(root.type).to.equal("json");
      expect(at("/0", root).type).to.equal("json");
    });

    test("locations", async () => {
      const { root } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "properties": { "a/b": { "const": [1] } }
      }`);

      expect(root.location).to.equal(`${baseUri}#`);
      expect(at("/properties", root).location).to.equal(`${baseUri}#/properties`);
      expect(at("/properties/a~1b", root).location).to.equal(`${baseUri}#/properties/a~1b`);
      expect(at("/properties/a~1b/const/0", root).location).to.equal(`${baseUri}#/properties/a~1b/const/0`);
    });

    test("locations are percent-encoded where a fragment requires it", async () => {
      const { root } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "properties": { "a^b": { "const": { "c d": 1, "rosé": 2 } } }
      }`);

      expect(at("/properties/a^b", root).location).to.equal(`${baseUri}#/properties/a%5Eb`);
      expect(at("/properties/a^b/const/c d", root).location).to.equal(`${baseUri}#/properties/a%5Eb/const/c%20d`);
      expect(at("/properties/a^b/const/rosé", root).location).to.equal(`${baseUri}#/properties/a%5Eb/const/rosé`);
    });
  });

  describe("schema resources", () => {
    test("the document's URI", async () => {
      const { document } = await resolve(jsonSchema, `{ "$schema": "${dialectUri}" }`);

      expect(document).to.include({ type: "json-schema-document", uri: baseUri, dialectUri: dialectUri });
      expect(document.embedded).to.eql({ [baseUri]: document });
    });

    test("$id at the root changes the document's URI", async () => {
      const { document, root } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$id": "/root",
        "properties": { "foo": {} }
      }`);

      expect(document.uri).to.equal("https://example.com/root");
      expect(document.embedded).to.eql({ "https://example.com/root": document });
      expect(at("/properties/foo", root).location).to.equal("https://example.com/root#/properties/foo");
    });

    test("an $id that breaks its scheme's rules is reported", async () => {
      const { file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$defs": {
          "a": { "$id": "http:///a" },
          "b": { "$id": "urn:example" }
        }
      }`);

      expect(file.messages.map(({ reason, ruleId }) => [reason, ruleId])).to.eql([
        ["'http:///a' isn't a valid URI reference: an http URI's host must be non-empty", idKeyword.uri],
        ["'urn:example' isn't a valid URI reference: a urn URI's path must be a NID, \":\", and an NSS, in ASCII, like example:a", idKeyword.uri]
      ]);
    });

    test("a reference that breaks its scheme's rules is reported and has no URI", async () => {
      const { root, file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$id": "urn:example:a",
        "$defs": {
          "a": { "$ref": "http:///a" },
          "b": { "$ref": "b" }
        }
      }`);

      expect(file.messages.map(({ ruleId }) => ruleId)).to.eql([
        "https://example.com/keyword/ref",
        "https://example.com/keyword/ref"
      ]);
      expect(at("/$defs/a/$ref", root).href).to.equal(undefined);
      expect(at("/$defs/b/$ref", root).href).to.equal(undefined);
    });

    test("a relative $id or reference that can't be resolved against a urn: URI says so", async () => {
      const { file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$id": "urn:example:a",
        "$defs": {
          "a": { "$id": "./a.schema.json" },
          "b": { "$ref": "./a.schema.json" },
          "c": { "$ref": "#/$defs/b" },
          "d": { "$ref": "urn:example" }
        }
      }`);

      const relative = "'./a.schema.json' is relative, and the schema isn't identified by a URI it can be resolved against. Identify the schema with an absolute URI, like 'https://example.com/schema'.";
      expect(file.messages.map(({ reason, ruleId }) => [reason, ruleId])).to.eql([
        [relative, idKeyword.uri],
        [relative, "https://example.com/keyword/ref"],
        ["'urn:example' isn't a valid URI reference: a urn URI's path must be a NID, \":\", and an NSS, in ASCII, like example:a", "https://example.com/keyword/ref"]
      ]);
    });

    test("identifiers and references are normalized", async () => {
      const { document, root } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$id": "HTTPS://Example.com/a/../%7Eroot",
        "$ref": "HTTPS://Example.com/%7Eother#/$defs/a"
      }`);

      expect(document.uri).to.equal("https://example.com/~root");
      expect(at("/$ref", root).href).to.equal("https://example.com/~other#/$defs/a");
    });

    test("the document's URI comes from the file's path", async () => {
      const { document } = await resolve(jsonSchema, `{ "$schema": "${dialectUri}" }`, { path: "/path/to/my schema.json" });

      expect(document.uri).to.equal("file:///path/to/my%20schema.json");
    });

    test("embedded resources", async () => {
      const { document, root, file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$defs": {
          "foo": {
            "$id": "/foo",
            "properties": { "bar": {} }
          }
        }
      }`);

      expect(file.messages).to.eql([]);

      const foo = at("/$defs/foo", root);
      const fooResource = document.embedded["https://example.com/foo"];
      expect(fooResource).to.include({ uri: "https://example.com/foo", dialectUri: dialectUri });
      expect(fooResource.children[0]).to.equal(foo);
      expect(fooResource.embedded).to.equal(document.embedded);
      expect(Object.keys(document.embedded)).to.eql([baseUri, "https://example.com/foo"]);

      expect(foo.location).to.equal("https://example.com/foo#");
      expect(at("/$defs/foo/properties/bar", root).location).to.equal("https://example.com/foo#/properties/bar");
    });

    test("a relative $id resolves against the resource it's embedded in", async () => {
      const { document } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$defs": {
          "foo": {
            "$id": "https://other.example.com/a/",
            "$defs": {
              "bar": { "$id": "b" }
            }
          }
        }
      }`);

      expect(Object.keys(document.embedded)).to.include("https://other.example.com/a/b");
    });

    test("$id can't have a fragment", async () => {
      const { document, file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$defs": { "foo": { "$id": "/foo#bar" } }
      }`);

      expect(ruleIds(file)).to.eql([idKeyword.uri]);
      expect(Object.keys(document.embedded)).to.eql([baseUri]);
    });

    test("a schema can't be identified by a file", async () => {
      const { file, document } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$id": "file:///folder/root.json",
        "$defs": {
          "foo": { "$id": "file:///folder/foo.json" }
        }
      }`);

      expect(ruleIds(file)).to.eql(["file-uri-not-allowed", "file-uri-not-allowed"]);
      expect(document.uri).to.equal(baseUri);
    });

    // A file is where a schema is, not what it is
    test("a schema retrieved from a file can't be identified by one either", async () => {
      const { file, document } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$id": "file:///folder/root.json"
      }`, { uri: "file:///other/schema.json" });

      expect(file.messages.map((message) => [message.ruleId, message.reason])).to.eql([
        ["file-uri-not-allowed", "'file:///folder/root.json' identifies the schema by a 'file:' URI. Give it an absolute URI that isn't a file, or no identifier."]
      ]);
      expect(document.uri).to.equal("file:///other/schema.json");
    });

    test("a relative $id in a file is relative to the file in an embedded schema", async () => {
      const { file, document, root } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$defs": { "foo": { "$id": "foo.json", "$ref": "bar.json" } }
      }`, { uri: "file:///folder/schema.json" });

      expect(file.messages).to.eql([]);
      expect(Object.keys(document.embedded)).to.eql(["file:///folder/schema.json", "file:///folder/foo.json"]);
      expect(at("/$defs/foo/$ref", root).href).to.equal("file:///folder/bar.json");
    });

    test("a relative $id at the root of a file isn't allowed", async () => {
      const { file, document } = await resolve(jsonSchema, `{ "$schema": "${dialectUri}", "$id": "foo.json" }`, { uri: "file:///folder/schema.json" });

      expect(file.messages.map((message) => message.reason)).to.eql([
        "'foo.json' identifies the schema by a 'file:' URI. Give it an absolute URI that isn't a file, or no identifier."
      ]);
      expect(document.uri).to.equal("file:///folder/schema.json");
    });

    test("an embedded schema in a file can't be identified by a file: URI", async () => {
      const { file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$defs": { "foo": { "$id": "file:///folder/foo.json" } }
      }`, { uri: "file:///folder/schema.json" });

      expect(ruleIds(file)).to.eql(["file-uri-not-allowed"]);
    });

    test("a relative $id under an identifier that isn't a file", async () => {
      const { file, document } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$id": "https://example.com/schema",
        "$defs": { "foo": { "$id": "foo" } }
      }`, { uri: "file:///folder/schema.json" });

      expect(ruleIds(file)).to.eql([]);
      expect(Object.keys(document.embedded)).to.eql(["https://example.com/schema", "https://example.com/foo"]);
    });

    test("duplicate $id", async () => {
      const { file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$defs": {
          "foo": { "$id": "/foo" },
          "bar": { "$id": "/foo" }
        }
      }`);

      expect(ruleIds(file)).to.eql(["duplicate-id"]);
    });
  });

  describe("anchors", () => {
    test("$anchor", async () => {
      const { document } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$anchor": "root",
        "$defs": { "foo": { "$anchor": "foo" } }
      }`);

      expect(document.anchors).to.eql({ root: "", foo: "/$defs/foo" });
    });

    test("an anchor belongs to the resource its schema starts, even if it comes first", async () => {
      const { document } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$defs": { "foo": { "$anchor": "foo", "$id": "/foo" } }
      }`);

      expect(document.anchors).to.eql({});
      expect(document.embedded["https://example.com/foo"].anchors).to.eql({ foo: "" });
    });

    test("$dynamicAnchor", async () => {
      const { document } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$defs": { "foo": { "$dynamicAnchor": "foo" } }
      }`);

      expect(document.dynamicAnchors).to.eql({ foo: "/$defs/foo" });
      expect(document.anchors).to.eql({ foo: "/$defs/foo" });
    });

    test("$recursiveAnchor", async () => {
      const { document } = await resolve(jsonSchema, `{ "$schema": "${dialectUri}", "$recursiveAnchor": true }`);

      expect(document.dynamicAnchors).to.eql({ "": "" });
    });

    test("anchors with names every object inherits", async () => {
      const { document, file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$defs": {
          "foo": { "$anchor": "constructor" },
          "bar": { "$anchor": "__proto__" },
          "baz": { "$dynamicAnchor": "toString" }
        }
      }`);

      expect(file.messages).to.eql([]);
      expect(Object.entries(document.anchors)).to.eql([["constructor", "/$defs/foo"], ["__proto__", "/$defs/bar"], ["toString", "/$defs/baz"]]);
      expect(Object.entries(document.dynamicAnchors)).to.eql([["toString", "/$defs/baz"]]);
    });

    test("duplicate anchors", async () => {
      const { document, file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$defs": {
          "foo": { "$anchor": "foo" },
          "bar": { "$anchor": "foo" }
        }
      }`);

      expect(ruleIds(file)).to.eql(["duplicate-anchor"]);
      expect(document.anchors).to.eql({ foo: "/$defs/foo" });
    });

    // Relative to the working directory, so it doesn't reveal where the file is
    test("a duplicate anchor in a file is said relative to the working directory", async () => {
      const { file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$defs": {
          "foo": { "$anchor": "foo" },
          "bar": { "$anchor": "foo" }
        }
      }`, { path: "/folder/root.json" });

      expect(file.messages.map((message) => message.reason)).to.eql([`The 'foo' anchor is already defined in '${relative(cwd(), "/folder/root.json")}'`]);
    });
  });

  describe("dialects", () => {
    test("no dialect", async () => {
      const { root, file } = await resolve(jsonSchema, `{ "type": "string" }`);

      expect(ruleIds(file)).to.eql(["missing-dialect"]);
      expect(root.type).to.equal("json");
      expect(keywordNode(root, "type").keywordUri).to.equal(undefined);
    });

    test("the dialect option", async () => {
      const { root, file } = await resolve(jsonSchema, `{ "type": "string" }`, { dialectUri });

      expect(file.messages).to.eql([]);
      expect(root).to.include({ type: "json-schema", dialectUri: dialectUri });
    });

    describe("defaultDialects", () => {
      const folder = "https://example.com/schemas/";
      const uri = `${folder}a`;

      test("a key gives a schema without $schema its dialect", async () => {
        const { document, file } = await resolve(testJsonSchema({ config: { defaultDialects: { [folder]: dialectUri } } }), `{ "type": "string" }`, { uri });
        expect(file.messages).to.eql([]);
        expect(document.dialectUri).to.equal(dialectUri);
      });

      test("a relative key and a file's path", async () => {
        const { document, file } = await resolve(testJsonSchema({ config: { defaultDialects: { "./schemas/": dialectUri } } }), `{ "type": "string" }`, { path: "schemas/a.json" });
        expect(file.messages).to.eql([]);
        expect(document.dialectUri).to.equal(dialectUri);
      });

      test("the dialectUri option wins", async () => {
        const { document } = await resolve(testJsonSchema({ config: { defaultDialects: { [folder]: legacyDialectUri } } }), `{ "type": "string" }`, { uri, dialectUri });
        expect(document.dialectUri).to.equal(dialectUri);
      });

      test("$schema wins", async () => {
        const { document } = await resolve(testJsonSchema({ config: { defaultDialects: { [folder]: legacyDialectUri } } }), `{ "$schema": "${dialectUri}", "type": "string" }`, { uri });
        expect(document.dialectUri).to.equal(dialectUri);
      });

      test("a schema no key matches still needs a dialect", async () => {
        const { file } = await resolve(testJsonSchema({ config: { defaultDialects: { [folder]: dialectUri } } }), `{ "type": "string" }`, { uri: "https://example.com/other/a" });
        expect(file.messages.map((message) => message.ruleId)).to.eql(["missing-dialect"]);
      });
    });

    test("$schema takes precedence over the dialect option", async () => {
      const { root } = await resolve(jsonSchema, `{ "$schema": "${legacyDialectUri}" }`, { dialectUri });

      expect(root.type === "json-schema" && root.dialectUri).to.equal(legacyDialectUri);
    });

    test("an embedded resource with a different dialect", async () => {
      const { document, root, file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$defs": {
          "foo": {
            "$schema": "${legacyDialectUri}",
            "$id": "/foo",
            "definitions": { "bar": {} }
          }
        }
      }`);

      expect(file.messages).to.eql([]);
      expect(document.embedded["https://example.com/foo"].dialectUri).to.equal(legacyDialectUri);
      expect(keywordNode(at("/$defs/foo", root), "definitions").keywordUri).to.equal(definitionsKeyword.uri);
      expect(at("/$defs/foo/definitions/bar", root).dialectUri).to.equal(legacyDialectUri);
    });

    test("$schema is ignored where a resource doesn't start", async () => {
      const { root, file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$defs": {
          "foo": {
            "$schema": "${legacyDialectUri}",
            "definitions": {}
          }
        }
      }`);

      // `misplaced-dialect` reports it
      expect(file.messages).to.eql([]);
      expect(at("/$defs/foo", root).dialectUri).to.equal(dialectUri);
      expect(keywordNode(at("/$defs/foo", root), "definitions").keywordUri).to.equal("https://json-schema.org/keyword/unknown#definitions");
    });

    test("$schema is ignored where a resource doesn't start, even if its dialect makes the schema a reference", async () => {
      const { root, file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "$defs": {
          "foo": {
            "$schema": "${legacyDialectUri}",
            "$ref": "#/$defs/bar",
            "$anchor": "foo"
          },
          "bar": {}
        }
      }`);

      // In the legacy dialect, `$ref` would replace the schema
      expect(file.messages).to.eql([]);
      expect(at("/$defs/foo", root)).to.include({ type: "json-schema", dialectUri });
      expect(keywordNode(at("/$defs/foo", root), "$anchor").keywordUri).to.equal("https://json-schema.org/keyword/anchor");
    });

    test("a dialect that can't be retrieved", async () => {
      const { root, file } = await resolve(jsonSchema, `{ "$schema": "test:/does-not-exist" }`);

      expect(ruleIds(file)).to.eql(["unknown-dialect"]);
      expect(root.type).to.equal("json");
    });

    test("a dialect that's a file", async () => {
      const { root, file } = await resolve(jsonSchema, `{ "$schema": "file:///folder/meta.schema.json" }`);

      expect(file.messages.map(({ reason, ruleId }) => [reason, ruleId])).to.eql([
        ["The 'file:///folder/meta.schema.json' dialect is a 'file:' URI, which only finds the file on this machine. Use the URI its meta-schema's '$id' identifies it with.", "file-uri-not-allowed"]
      ]);
      expect(root.type).to.equal("json");
    });

    test("a dialect from outside the schema can't be a file: URI", async () => {
      const { file } = await resolve(jsonSchema, `{}`, { dialectUri: "file:///folder/meta.schema.json" });

      expect(file.messages.map(({ reason, ruleId }) => [reason, ruleId])).to.eql([
        ["The 'file:///folder/meta.schema.json' dialect is a 'file:' URI, which only finds the file on this machine. Use the URI its meta-schema's '$id' identifies it with.", "file-uri-not-allowed"]
      ]);
    });

    test("a response's Content-Type can't give a file: URI as the dialect", async () => {
      const metaUri = pathToFileURL(join(tmpdir(), "content-type-dialect.schema.json")).href;
      const uri = serve("content-type-file", { type: "string" }, `application/schema+json; schema="${metaUri}"`);
      const { file } = await resolve(jsonSchema, `{ "$schema": "${dialectUri}", "$ref": "${uri}" }`);
      const session = /** @type {Hyperjump<JsonSchemaConfig>} */ (file.data.jsonSchemaSession);

      await expect(browse(session, uri)).rejects.toThrow("is a 'file:' URI");
    });

    test("$schema that isn't a URI is an unknown dialect, with what's wrong with it", async () => {
      const { file } = await resolve(jsonSchema, `{ "$schema": "http://ex ample.com/" }`, { dialectUri });

      expect(file.messages.map(({ reason, ruleId }) => [reason, ruleId])).to.eql([
        ["'http://ex ample.com/' isn't a valid URI: \" \" isn't allowed in a host, at 9", "unknown-dialect"]
      ]);
    });

    test("$schema that isn't a string", async () => {
      const { root, file } = await resolve(jsonSchema, `{ "$schema": 42 }`, { dialectUri });

      expect(ruleIds(file)).to.eql(["invalid-dialect"]);
      expect(root.type).to.equal("json");
    });

    describe("from $vocabulary", () => {
      /** @type (name: string, vocabularies: Record<string, boolean>) => string */
      const metaSchema = (name, vocabularies) => {
        return serve(name, { $schema: dialectUri, $vocabulary: vocabularies });
      };

      /** @type (error: unknown) => string */
      const causes = (error) => {
        if (error instanceof SchemaError) {
          return error.messages.map((message) => `${message.message} ${causes(message.cause)}`).join(" ");
        }
        return error instanceof Error ? `${error.message} ${causes(error.cause)}` : "";
      };

      test("the dialect is built from the vocabularies", async () => {
        const uri = metaSchema("meta", {
          "https://example.com/vocab/core": true,
          "https://example.com/vocab/optional": false
        });
        const { root, file } = await resolve(jsonSchema, `{ "$schema": "${uri}", "$defs": { "foo": {} } }`);

        expect(file.messages).to.eql([]);
        expect(keywordNode(root, "$defs").keywordUri).to.equal("https://example.com/keyword/defs");
        expect(at("/$defs/foo", root).type).to.equal("json-schema");
      });

      test("a required vocabulary that isn't supported", async () => {
        const uri = metaSchema("required", { "https://example.com/vocab/required": true });
        const { file } = await resolve(jsonSchema, `{ "$schema": "${uri}" }`);

        expect(ruleIds(file)).to.eql(["unknown-dialect"]);
        expect(causes(file.messages[0])).to.contain("https://example.com/vocab/required");
      });

      test("a meta-schema that isn't a schema isn't used", async () => {
        const uri = serve("meta", { $vocabulary: { "https://example.com/vocab/core": true } }, "application/json");
        const { root, file } = await resolve(jsonSchema, `{ "$schema": "${uri}" }`);

        expect(ruleIds(file)).to.eql(["unknown-dialect"]);
        expect(causes(file.messages[0])).to.contain("isn't a schema");
        expect(root.type).to.equal("json");
      });

      test("a vocabulary that isn't a URI is reported, and the rest of the dialect is still built", async () => {
        const { document, file } = await resolve(jsonSchema, `{
          "$schema": "${dialectUri}",
          "$vocabulary": { "https://example.com/vocab/core": true, "http://ex ample.com/": false }
        }`);

        expect(file.messages.map(({ reason, ruleId }) => [reason, ruleId])).to.eql([
          ["'http://ex ample.com/' isn't a valid URI: \" \" isn't allowed in a host, at 9", vocabularyKeyword.uri]
        ]);
        expect(document.definedDialect?.keywords).to.include({ $id: idKeyword.uri });
      });

      test("the meta-schema records the dialect it defines", async () => {
        const { document, file } = await resolve(jsonSchema, `{
          "$schema": "${dialectUri}",
          "$vocabulary": { "https://example.com/vocab/core": true, "https://example.com/vocab/optional": false, "https://example.com/vocab/other": 42 }
        }`);

        // A value that isn't a boolean is ignored, though its check reports it
        expect(ruleIds(file)).to.eql([vocabularyKeyword.uri]);
        expect(document.definedDialect).to.eql({
          keywords: { $id: idKeyword.uri, $defs: "https://example.com/keyword/defs" },
          unknownKeywords: "annotation",
          formats: {},
          assertFormats: false
        });
      });

      test("a required vocabulary that isn't supported isn't a problem with the meta-schema", async () => {
        const { document, file } = await resolve(jsonSchema, `{
          "$schema": "${dialectUri}",
          "$vocabulary": { "https://example.com/vocab/required": true }
        }`);

        // `unsupported-vocabulary` reports it
        expect(file.messages).to.eql([]);
        expect(document.definedDialect?.unsupportedVocabularies).to.eql(["https://example.com/vocab/required"]);
      });

      test("a defined dialect can't have x- keywords", async () => {
        const keywordUri = "https://example.com/keyword/define-reserved";
        const jsonSchema = testJsonSchema({
          extension: {
            keywords: {
              defineReserved: {
                uri: keywordUri,
                shape: "data",
                resolve: (_valueNode, context) => {
                  context.defineDialect({ keywords: { "x-foo": "https://example.com/keyword/foo" }, unknownKeywords: "annotation" });
                }
              }
            }
          }
        });
        const { document, file } = await resolve(jsonSchema, `{
          "$schema": "${dialectUri}",
          "defineReserved": true
        }`);

        expect(ruleIds(file)).to.eql([keywordUri]);
        expect(document.definedDialect).to.equal(undefined);
      });

      test("an embedded resource doesn't define a dialect", async () => {
        // Its URI only finds it from a reference in the same document, so
        // `getDialect` can't find it
        const { document, file } = await resolve(jsonSchema, `{
          "$schema": "${dialectUri}",
          "$defs": {
            "meta": { "$id": "meta", "$vocabulary": { "https://example.com/vocab/core": true } }
          }
        }`);

        expect(file.messages).to.eql([]);
        expect(document.definedDialect).to.equal(undefined);
        expect(document.embedded["https://example.com/meta"].definedDialect).to.equal(undefined);
      });

      test("a dialect is only defined where a schema resource starts", async () => {
        const { document, file } = await resolve(jsonSchema, `{
          "$schema": "${dialectUri}",
          "$defs": {
            "foo": { "$vocabulary": { "https://example.com/vocab/core": true } }
          }
        }`);

        // `misplaced-vocabulary` reports it
        expect(file.messages).to.eql([]);
        expect(Object.values(document.embedded).map((resource) => resource.definedDialect)).to.eql([undefined]);
      });

      test("a self-describing meta-schema's dialect has to be added", { timeout: 2000 }, async () => {
        const uri = serve("self", { $schema: "test:/self", $vocabulary: { "https://example.com/vocab/core": true } });
        const { file } = await resolve(jsonSchema, `{ "$schema": "${uri}" }`);

        expect(ruleIds(file)).to.eql(["unknown-dialect"]);
        expect(causes(file.messages[0])).to.contain("describes itself");
      });

      test("meta-schemas that depend on each other", { timeout: 2000 }, async () => {
        const aUri = serve("a", { $schema: "test:/b", $vocabulary: { "https://example.com/vocab/core": true } });
        serve("b", { $schema: aUri, $vocabulary: { "https://example.com/vocab/core": true } });
        const { file } = await resolve(jsonSchema, `{ "$schema": "${aUri}" }`);

        expect(ruleIds(file)).to.eql(["unknown-dialect"]);

        expect(causes(file.messages[0])).to.contain("depend on each other");
      });

      test("a schema and a meta-schema with a resource in its dialect", { timeout: 2000 }, async () => {
        const vocabulary = { "https://example.com/vocab/core": true };
        const schemaUri = "test:/in-m";
        const metaUri = serve("m", { $schema: dialectUri, $vocabulary: vocabulary, $defs: { x: { $id: "test:/x", $schema: schemaUri } } });
        serve("in-m", { $schema: metaUri });
        const { file } = await resolve(jsonSchema, `{ "$schema": "${metaUri}" }`, { uri: schemaUri });

        expect(ruleIds(file)).to.eql(["unknown-dialect"]);
        expect(causes(file.messages[0])).to.contain("depend on each other");
      });

      test("a schema with a resource whose meta-schema is in the schema's dialect", { timeout: 2000 }, async () => {
        const schemaUri = "test:/with-n";
        const metaUri = serve("n", { $schema: schemaUri, $vocabulary: { "https://example.com/vocab/core": true } });
        const schema = { $schema: dialectUri, $defs: { x: { $id: "test:/y", $schema: metaUri } } };
        serve("with-n", schema);
        const { file } = await resolve(jsonSchema, JSON.stringify(schema), { uri: schemaUri });

        expect(ruleIds(file)).to.eql(["unknown-dialect"]);
        expect(causes(file.messages[0])).to.contain("depend on each other");
      });

      test("a resource in the dialect of the document it's in", { timeout: 2000 }, async () => {
        const schemaUri = "test:/own";
        const schema = { $schema: dialectUri, $vocabulary: { "https://example.com/vocab/core": true }, $defs: { x: { $id: "test:/z", $schema: schemaUri } } };
        serve("own", schema);
        const { file } = await resolve(jsonSchema, JSON.stringify(schema), { uri: schemaUri });

        expect(ruleIds(file)).to.eql(["unknown-dialect"]);
        expect(file.messages[0].reason).to.contain("describes itself");
      });

      test("a self-describing meta-schema that's redirected to", { timeout: 2000 }, async () => {
        const uri = redirect("moved-self", "test:/v2/self");
        serve("v2/self", { $schema: uri, $vocabulary: { "https://example.com/vocab/core": true } });
        const { file } = await resolve(jsonSchema, `{ "$schema": "${uri}" }`);

        expect(ruleIds(file)).to.eql(["unknown-dialect"]);
        expect(causes(file.messages[0])).to.contain("describes itself");
      });

      test("meta-schemas that depend on each other, one redirected to", { timeout: 2000 }, async () => {
        const aUri = redirect("moved-a", "test:/v2/a");
        serve("v2/a", { $schema: "test:/of-moved-a", $vocabulary: { "https://example.com/vocab/core": true } });
        serve("of-moved-a", { $schema: aUri, $vocabulary: { "https://example.com/vocab/core": true } });
        const { file } = await resolve(jsonSchema, `{ "$schema": "${aUri}" }`);

        expect(ruleIds(file)).to.eql(["unknown-dialect"]);
        expect(causes(file.messages[0])).to.contain("depend on each other");
      });

      test("a meta-schema without $vocabulary", async () => {
        const uri = serve("none", { $schema: dialectUri });
        const { file } = await resolve(jsonSchema, `{ "$schema": "${uri}" }`);

        expect(ruleIds(file)).to.eql(["unknown-dialect"]);
        expect(causes(file.messages[0])).to.contain("doesn't define a dialect");
      });

      test("a self-describing meta-schema doesn't replace a dialect that's already defined", async () => {
        const dialect = definitionsOf(jsonSchema).dialects[toId(dialectUri)];
        const { root, file } = await resolve(jsonSchema, `{
          "$schema": "${dialectUri}",
          "$vocabulary": { "https://example.com/vocab/core": true }
        }`, { uri: dialectUri });

        expect(file.messages).to.eql([]);
        expect(root).to.include({ type: "json-schema", dialectUri: dialectUri });
        expect(definitionsOf(jsonSchema).dialects[toId(dialectUri)]).to.equal(dialect);
      });
    });
  });

  describe("draft-04 through draft-07", () => {
    test("$ref replaces the whole schema", async () => {
      const { document, root, file } = await resolve(jsonSchema, `{
        "$schema": "${legacyDialectUri}",
        "definitions": { "a": { "type": "string" } },
        "properties": {
          "foo": { "$ref": "#/definitions/a", "$id": "https://other.example.com/", "type": "number" }
        }
      }`);

      expect(file.messages).to.eql([]);

      const foo = at("/properties/foo", root);
      expect(foo).to.include({ type: "jref-reference", href: `${baseUri}#/definitions/a`, location: `${baseUri}#/properties/foo` });
      expect(foo).not.to.have.property("jsonType");
      const written = foo.children[0];
      expect(written).to.include({ type: "json", jsonType: "object", location: `${baseUri}#/properties/foo` });
      expect(keywordNode(written, "$ref").keywordUri).to.equal(undefined);
      expect(keywordNode(written, "type").keywordUri).to.equal(undefined);
      expect(keywordNode(written, "type").children[1]).to.include({ type: "json", location: `${baseUri}#/properties/foo/type` });
      expect(Object.keys(document.embedded)).to.eql([baseUri]);
    });

    test("definitions next to $ref is data, like everything else in it", async () => {
      const { document, root, file } = await resolve(jsonSchema, `{
        "$schema": "${legacyDialectUri}",
        "$ref": "#/definitions/a",
        "type": "number",
        "definitions": {
          "a": { "type": "string" },
          "b": { "$id": "/b", "$ref": "#" }
        }
      }`);

      expect(file.messages).to.eql([]);
      expect(root).to.include({ type: "jref-reference", href: `${baseUri}#/definitions/a` });
      const written = /** @type JsonSchemaReferenceNode<JsonErrorNode> */ (root).children[0];
      expect(keywordNode(written, "definitions").keywordUri).to.equal(undefined);
      expect(keywordNode(written, "type").keywordUri).to.equal(undefined);
      const definitions = keywordNode(written, "definitions").children[1];
      expect(at("/a", definitions)).to.include({ type: "json", location: `${baseUri}#/definitions/a` });
      expect(at("/b", definitions).type).to.equal("json");
      expect(Object.keys(document.embedded)).to.eql([baseUri]);
    });

    test("definitions next to $ref doesn't identify schemas, and isn't checked", async () => {
      const { document, file } = await resolve(jsonSchema, `{
        "$schema": "${legacyDialectUri}",
        "$ref": "#/definitions/a",
        "definitions": {
          "a": { "$id": "/a", "type": "string" },
          "b": 42
        }
      }`);

      expect(ruleIds(file)).to.eql([]);
      expect(Object.keys(document.embedded)).to.eql([baseUri]);
    });

    test("a $ref written as a file: URI is reported and doesn't replace the schema", async () => {
      const { root, file } = await resolve(jsonSchema, `{
        "$schema": "${legacyDialectUri}",
        "definitions": { "a": { "$ref": "file:///folder/a.schema.json" } }
      }`);

      expect(file.messages.map(({ reason, ruleId }) => [reason, ruleId])).to.eql([
        ["The reference to 'file:///folder/a.schema.json' is a 'file:' URI, which only finds the file on this machine. Use a reference relative to the schema.", "file-uri-not-allowed"]
      ]);
      expect(at("/definitions/a", root).type).to.equal("json-schema");
    });

    test("an invalid $id is reported", async () => {
      const { file } = await resolve(jsonSchema, `{
        "$schema": "${legacyDialectUri}",
        "definitions": { "a": { "$id": "http://[bad" } }
      }`);

      expect(ruleIds(file)).to.eql([legacyIdKeyword.uri]);
    });

    test("an invalid fragment-only $id says what's wrong with it", async () => {
      const { file } = await resolve(jsonSchema, `{
        "$schema": "${legacyDialectUri}",
        "definitions": { "a": { "$id": "#a b" } }
      }`);

      expect(file.messages.map(({ reason }) => reason)).to.eql(["'#a b' isn't a valid URI reference: \" \" isn't allowed in a fragment, at 2"]);
    });

    test("unknown keywords ignored because of $ref aren't reported", async () => {
      const jsonSchema = testJsonSchema({
        dialects: [{
          uri: "https://example.com/strict-legacy",
          keywords: { $ref: legacyRefKeyword.uri },
          unknownKeywords: "error"
        }]
      });
      const { file } = await resolve(jsonSchema, `{
        "$schema": "https://example.com/strict-legacy",
        "$ref": "#",
        "foo": 42
      }`);

      expect(file.messages).to.eql([]);
    });

    test("keywords ignored because of $ref aren't reported", async () => {
      const { root, file } = await resolve(jsonSchema, `{
        "$schema": "${legacyDialectUri}",
        "definitions": { "a": { "$ref": "#", "$id": "http://[bad" } }
      }`);

      expect(file.messages).to.eql([]);
      expect(at("/definitions/a", root).type).to.equal("jref-reference");
    });

    test("a fragment-only $id is an anchor", async () => {
      const { document } = await resolve(jsonSchema, `{
        "$schema": "${legacyDialectUri}",
        "definitions": { "a": { "$id": "#foo" } }
      }`);

      expect(document.anchors).to.eql({ foo: "/definitions/a" });
      expect(Object.keys(document.embedded)).to.eql([baseUri]);
    });

    test("$id with a fragment identifies a resource and an anchor", async () => {
      const { document } = await resolve(jsonSchema, `{
        "$schema": "${legacyDialectUri}",
        "definitions": { "a": { "$id": "/a#foo" } }
      }`);

      expect(document.embedded["https://example.com/a"].anchors).to.eql({ foo: "" });
    });
  });

  describe("error tolerant parsing", () => {
    test("values that couldn't be parsed are skipped", async () => {
      const { root, file } = await resolve(jsonSchema, `{
        "$schema": "${dialectUri}",
        "properties": { "foo": , "bar": { "type": NaN } },
        "allOf": [{ "type": "string" }]
      }`, { accept: "failure" });

      expect(ruleIds(file).every((ruleId) => ruleId !== undefined)).to.equal(true);
      expect(file.messages.every((message) => message.source === "json")).to.equal(true);
      expect(root.type).to.equal("json-schema");
      expect(at("/properties/bar", root).type).to.equal("json-schema");
      expect(at("/properties/bar/type", root)).to.include({ type: "json-invalid", location: `${baseUri}#/properties/bar/type` });
      expect(at("/allOf/0", root).type).to.equal("json-schema");
    });
  });

  describe("retrieving schemas", () => {
    /** @type string */
    let directory;

    /** @type (name: string, schema: unknown) => Promise<string> */
    const schemaFile = async (name, schema) => {
      const path = join(directory, name);
      await writeFile(path, JSON.stringify(schema));
      return pathToFileURL(path).toString();
    };

    beforeAll(async () => {
      directory = await mkdtemp(join(tmpdir(), "json-schema-"));
    });

    afterAll(async () => {
      await rm(directory, { recursive: true });
    });

    test("a .schema.json file is a schema", async () => {
      const session = new Hyperjump(jsonSchema);
      const uri = await schemaFile("main.schema.json", {
        $schema: dialectUri,
        $defs: { foo: { $anchor: "foo", type: "string" } }
      });

      const foo = await browse(session, `${uri}#foo`);
      expect(foo.node).to.include({ type: "json-schema", location: `${uri}#/$defs/foo` });
    });

    test("a reference that's a keyword's value is followed, like a schema that's a reference", async () => {
      const session = new Hyperjump(jsonSchema);
      const uri = await schemaFile("ref.schema.json", {
        $schema: dialectUri,
        properties: { foo: { $ref: "#/$defs/a" } },
        $defs: { a: { type: "string" } }
      });

      const written = await browse(session, `${uri}#/properties/foo/$ref`, { reference: "manual" });
      expect(written.node).to.include({ type: "jref-reference", href: `${uri}#/$defs/a` });
      expect(/** @type JsonSchemaReferenceNode */ (written.node).children[0]).to.include({ type: "json", jsonType: "string", value: "#/$defs/a" });

      const followed = await browse(session, `${uri}#/properties/foo/$ref`);
      expect(jrefLocation(followed)).to.equal(`${uri}#/$defs/a`);

      const foo = await browse(session, `${uri}#/properties/foo`);
      expect(foo.node, "the schema it's in isn't a reference").to.include({ type: "json-schema" });
      const selected = await jrefSelect(session, "> [key=$ref]", schemaTarget(foo));
      expect(selected && jrefLocation(selected)).to.equal(`${uri}#/$defs/a`);
    });

    test("a root $ref can't find a schema in the definitions next to it, because a reference is a scalar", async () => {
      const session = new Hyperjump(jsonSchema);
      const uri = await schemaFile("root-ref.schema.json", {
        $schema: legacyDialectUri,
        $ref: "#/definitions/a",
        definitions: { a: { type: "string" } }
      });

      await expect(browse(session, uri)).rejects.toMatchObject({ cause: { code: "ERR_POINTER_NOT_INDEXABLE" } });
    });

    test("references between embedded resources", async () => {
      const session = new Hyperjump(jsonSchema);
      const uri = await schemaFile("embedded.schema.json", {
        $schema: legacyDialectUri,
        properties: { foo: { $ref: "https://example.com/a" } },
        definitions: {
          a: { $id: "https://example.com/a", properties: { b: { $ref: "b" } } },
          b: { $id: "https://example.com/b", type: "string" }
        }
      });

      const a = await browse(session, `${uri}#/properties/foo`);
      expect(jrefLocation(a)).to.equal("https://example.com/a#");

      const b = await jrefSelect(session, "> [key=properties] > [key=b]", schemaTarget(a));
      expect(b && jrefLocation(b)).to.equal("https://example.com/b#");
    });

    test("an embedded resource can reference the document that embeds it", async () => {
      const session = new Hyperjump(jsonSchema);
      const uri = await schemaFile("embedding.schema.json", {
        $schema: legacyDialectUri,
        $id: "https://example.com/embedding",
        properties: { foo: { $ref: "https://example.com/c" } },
        definitions: {
          c: { $id: "https://example.com/c", properties: { root: { $ref: "embedding#/definitions/d" } } },
          d: { type: "string" }
        }
      });

      const c = await browse(session, `${uri}#/properties/foo`);
      const d = await jrefSelect(session, "> [key=properties] > [key=root]", schemaTarget(c));
      expect(d && jrefLocation(d)).to.equal("https://example.com/embedding#/definitions/d");
    });

    test("an embedded resource isn't visible outside the document that embeds it", async () => {
      const session = new Hyperjump(jsonSchema);
      const embeddedUri = "https://example.com/embedded-only";
      const uri = await schemaFile("embeds-a-file.schema.json", {
        $schema: legacyDialectUri,
        definitions: { e: { $id: embeddedUri, type: "string" } }
      });

      const root = await browse(session, uri);
      expect(jrefLocation(await browse(session, embeddedUri, { referencedFrom: root }))).to.equal(`${embeddedUri}#`);
      await expect(browse(session, embeddedUri)).rejects.toMatchObject({ cause: { code: "ERR_RETRIEVAL_NOT_ALLOWED" } });
    });

    test("a schema with problems can't be retrieved", async () => {
      const session = new Hyperjump(jsonSchema);
      const uri = await schemaFile("invalid.schema.json", { type: "string" });

      // A schema that can't be used fails its retrieval with its problems
      await expect(browse(session, uri)).rejects.toMatchObject({
        name: "SchemaError",
        messages: [{ ruleId: "missing-dialect", severity: "error", documentUri: uri }]
      });
    });

    test("every problem in a schema is in the error", async () => {
      const session = new Hyperjump(jsonSchema);
      const path = join(directory, "problems.schema.json");
      await writeFile(path, `{
  "$schema": "${dialectUri}",
  "$id": "https://example.com/problems#foo",
  "$defs": { "a": "foo", },
}`);
      const uri = pathToFileURL(path).toString();

      await expect(browse(session, uri)).rejects.toMatchObject({
        messages: [
          { source: "json", ruleId: "trailing-comma", severity: "error", documentUri: uri, place: { start: { line: 4, column: 24 } } },
          { source: "json", ruleId: "trailing-comma", place: { start: { line: 4, column: 27 } } },
          { source: "json-schema", ruleId: idKeyword.uri, place: { start: { line: 3, column: 10 } } },
          { source: "json-schema", ruleId: "invalid-schema", place: { start: { line: 4, column: 19 } } }
        ]
      });
    });
  });
});

/**
 * The tests' sessions don't say their media types, so nothing is known
 * about what they find. These tests only find schemas.
 *
 * @type (target: Target) => Target<unknown, FollowedNode<JsonSchemaNode>>
 */
const schemaTarget = (target) => /** @type Target<unknown, FollowedNode<JsonSchemaNode>> */ (target);

/** @type Keyword<any, any, any>[] */
const testKeywords = [
  idKeyword,
  anchorKeyword,
  dynamicAnchorKeyword,
  legacyIdKeyword,
  legacyRefKeyword,
  recursiveAnchorKeyword,
  vocabularyKeyword,
  definitionsKeyword,
  { uri: "https://example.com/keyword/defs", shape: { map: "schema" } },
  { uri: "https://example.com/keyword/properties", shape: { map: "schema" } },
  { uri: "https://example.com/keyword/allOf", shape: { array: "schema" } },
  { uri: "https://example.com/keyword/items", shape: ["schema", { array: "schema" }] },
  { uri: "https://example.com/keyword/type", shape: "data" },
  { uri: "https://example.com/keyword/const", shape: "data" },
  { uri: "https://example.com/keyword/ref", shape: "reference" },
  { uri: "https://example.com/keyword/contentSchema", shape: "unappliedSchema" }
];

/**
 * The test dialects name their keywords by URI. Their definitions are in
 * `testKeywords`.
 *
 * @type DialectConfig
 */
const testDialect = {
  uri: dialectUri,
  keywords: {
    $id: idKeyword.uri,
    $anchor: anchorKeyword.uri,
    $dynamicAnchor: dynamicAnchorKeyword.uri,
    $recursiveAnchor: recursiveAnchorKeyword.uri,
    $vocabulary: vocabularyKeyword.uri,
    $defs: "https://example.com/keyword/defs",
    properties: "https://example.com/keyword/properties",
    allOf: "https://example.com/keyword/allOf",
    items: "https://example.com/keyword/items",
    type: "https://example.com/keyword/type",
    const: "https://example.com/keyword/const",
    $ref: "https://example.com/keyword/ref",
    contentSchema: "https://example.com/keyword/contentSchema"
  },
  unknownKeywords: "annotation",
  vocabularies: {
    "https://example.com/vocab/core": { keywords: { $id: idKeyword.uri, $defs: "https://example.com/keyword/defs" } }
  }
};

/** @type DialectConfig */
const legacyDialect = {
  uri: legacyDialectUri,
  keywords: {
    $id: legacyIdKeyword.uri,
    $ref: legacyRefKeyword.uri,
    definitions: definitionsKeyword.uri,
    properties: "https://example.com/keyword/properties",
    type: "https://example.com/keyword/type"
  },
  unknownKeywords: "ignore"
};

/** @type DialectConfig */
const strictDialect = {
  uri: strictDialectUri,
  keywords: {
    $id: idKeyword.uri,
    $defs: "https://example.com/keyword/defs",
    type: "https://example.com/keyword/type"
  },
  unknownKeywords: "error"
};

/**
 * A config with the test dialects, which can also retrieve `test:` URIs.
 * `extension` adds keywords to the main test dialect.
 *
 * @type (options?: { dialects?: DialectConfig[]; keywords?: Keyword<any, any, any>[]; extension?: DialectExtension; config?: Partial<JsonSchemaConfigOptions> }) => JsonSchemaConfig
 */
const testJsonSchema = ({ dialects = [], keywords = [], extension, config } = {}) => {
  const jsonSchema = jsonSchemaConfig({
    allowRetrieval: [pathToFileURL(join(tmpdir(), "/")).href, "test:/"],
    redirectSchemes: ["test:"],
    ...config,
    dialects: [extension ? extendDialect(testDialect, extension) : testDialect, legacyDialect, strictDialect, ...dialects],
    keywords: [...testKeywords, ...keywords],
    stack: nodeTransport({ schemes: { "test:": fetcher(respond) } })
  });
  return jsonSchema;
};

/** What the `test:` scheme serves: a body and its media type for each URI, or where it redirects to */
const served = new Map();

/** @type (name: string, json: unknown, contentType?: string) => string */
const serve = (name, json, contentType = "application/schema+json") => {
  const uri = `test:/${name}`;
  served.set(uri, [JSON.stringify(json), contentType]);
  return uri;
};

/** @type (name: string, location: string) => string */
const redirect = (name, location) => {
  const uri = `test:/${name}`;
  served.set(uri, location);
  return uri;
};

/** @type (request: Request) => Promise<Response> */
const respond = async ({ url: uri }) => {
  const resource = served.get(uri);
  if (resource === undefined) {
    return new Response(null, { status: 404 });
  }
  if (typeof resource === "string") {
    return new Response(null, { status: 301, headers: { Location: resource } });
  }

  const [body, contentType] = resource;
  return new Response(body, { headers: { "Content-Type": contentType } });
};

/**
 * @param {JsonSchemaConfig} jsonSchema
 * @param {string} json
 * @param {Partial<JsonSchemaResolveOptions> & { accept?: JsonParseStatus, path?: string, uri?: string }} [options]
 */
const resolve = async (jsonSchema, json, options = {}) => {
  const { accept, path, uri, ...resolveOptions } = options;
  const file = new VFile({ value: json, path });
  const processor = unified()
    .use(rejsonParse, { accept, ...path === undefined && { url: uri ?? baseUri } })
    .use(jsonSchemaResolve, { session: new Hyperjump(jsonSchema), ...resolveOptions });
  const document = await processor.run(processor.parse(file), file);

  return { document, file, root: /** @type JsonSchemaTolerantNode */ (document.children[0]) };
};

/**
 * A document for {@link resolveSchemaAt}, which is the resource at
 * `baseUri`, and a way to get its nodes
 *
 * @type (json: unknown) => { document: JsonSchemaDocumentNode; at: (pointer: string) => any }
 */
const documentOf = (json) => {
  const { document: tree } = fromJson(JSON.stringify(json), noUrl);
  /** @type JsonSchemaDocumentNode */
  const document = {
    type: "json-schema-document",
    status: tree.status,
    children: /** @type any */ (tree.children),
    comments: tree.comments,
    uri: toId(baseUri),
    url: baseUri,
    anchors: {},
    dynamicAnchors: {},
    embedded: {}
  };
  document.embedded[document.uri] = document;
  return { document, at: (pointer) => jsonPointerGet(pointer, /** @type any */ (document.children[0])) };
};

/** @type (pointer: string, node: JsonSchemaTolerantNode) => any */
const at = (pointer, node) => jsonPointerGet(pointer, node);

/** @type (node: JsonSchemaTolerantNode, name: string) => JsonSchemaKeywordNode<any> */
const keywordNode = (node, name) => {
  if (node.jsonType !== "object") {
    throw Error("Not an object");
  }
  const property = node.children.find((property) => property.children[0].value === name);
  if (!property) {
    throw Error(`No '${name}' property`);
  }
  return /** @type JsonSchemaKeywordNode<any> */ (property);
};

/** @type (file: VFile) => (string | undefined)[] */
const ruleIds = (file) => file.messages.map((message) => message.ruleId);
