import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { cwd } from "node:process";
import { describe, test, beforeAll, afterAll, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import { otherReferences } from "../../schema/test-other-references.js";
import referenceWithoutTarget from "./reference-without-target.js";

const v1 = "https://json-schema.org/v1";
const draft07 = "http://json-schema.org/draft-07/schema#";

describe("reference-without-target", () => {
  /** A directory in the working directory, which can be retrieved from */
  let directory = "";

  beforeAll(async () => {
    directory = await mkdtemp(join(cwd(), ".reference-without-target-test-"));
    await writeFile(join(directory, "other.schema.json"), JSON.stringify({ $schema: v1, $defs: { foo: { type: "string" } } }));
    await writeFile(join(directory, "plain.json"), JSON.stringify({ type: "string" }));
    await writeFile(join(directory, "invalid.schema.json"), JSON.stringify({ $schema: v1, minLength: -1 }));
  });

  afterAll(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  /** @type (name: string) => string */
  const fromWorkingDirectory = (name) => relative(cwd(), join(directory, name));

  /** @type (json: string) => Promise<VFile> */
  const lint = async (json) => {
    const file = new VFile({ path: join(directory, "a.schema.json"), value: json });
    await linter()
      .use(referenceWithoutTarget)
      .process(file);
    return file;
  };

  /** @type (file: VFile) => string[] */
  const reasons = (file) => file.messages.map((message) => message.reason);

  test("a JSON Pointer into the same document that finds nothing", async () => {
    const file = await lint(`{ "$schema": "${v1}", "$ref": "#/$defs/bar", "$defs": { "foo": true } }`);
    expect(reasons(file)).to.eql(["The reference doesn't find a schema, because there's no 'bar' in '#/$defs'"]);
    expect(file.messages[0].cause).to.equal(undefined);
    expect(file.messages[0]).toMatchObject({
      ruleId: "reference-without-target",
      source: "json-schema-lint",
      fatal: false,
      place: { start: { line: 1, column: 52 }, end: { line: 1, column: 65 } }
    });
  });

  test("a JSON Pointer into the same document that finds a schema", async () => {
    const file = await lint(`{ "$schema": "${v1}", "$ref": "#/$defs/foo", "$defs": { "foo": true } }`);
    expect(file.messages).to.eql([]);
  });

  test("an anchor that isn't in the document", async () => {
    const file = await lint(`{ "$schema": "${v1}", "$ref": "#foo" }`);
    expect(reasons(file)).to.eql(["The reference doesn't find a schema, because there's no 'foo' anchor in this schema"]);
  });

  test("a dynamic reference that finds nothing", async () => {
    const file = await lint(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "$dynamicRef": "#meta" }`);
    expect(reasons(file)).toEqual([expect.stringContaining("there's no 'meta' anchor")]);
  });

  test("a dynamic reference that finds a schema", async () => {
    const file = await lint(`{ "$schema": "https://json-schema.org/draft/2020-12/schema", "$dynamicAnchor": "meta", "$dynamicRef": "#meta" }`);
    expect(file.messages).to.eql([]);
  });

  test("an embedded resource", async () => {
    const file = await lint(`{
      "$schema": "${v1}",
      "$ref": "https://example.com/embedded#/$defs/bar",
      "$defs": {
        "embedded": { "$id": "https://example.com/embedded", "$defs": { "bar": true } }
      }
    }`);
    expect(file.messages).to.eql([]);
  });

  test("a location in a value that isn't a schema", async () => {
    const file = await lint(`{ "$schema": "${v1}", "$ref": "#/const/type", "const": { "type": "string" } }`);
    expect(reasons(file)).toEqual([expect.stringContaining("isn't a schema")]);
  });

  test("a location in a keyword that isn't one in the dialect", async () => {
    const file = await lint(`{
      "$schema": "https://json-schema.org/draft/2020-12/schema",
      "$ref": "#/definitions/foo",
      "definitions": { "foo": { "type": "string" } }
    }`);
    expect(reasons(file)).toEqual([expect.stringContaining("isn't a schema")]);
  });

  test("something that isn't a schema", async () => {
    const file = await lint(`{ "$schema": "${v1}", "$ref": "#/$defs", "$defs": { "foo": true } }`);
    expect(reasons(file)).toEqual([expect.stringContaining("isn't a schema")]);
  });

  test("a file that finds a schema", async () => {
    const file = await lint(`{ "$schema": "${v1}", "$ref": "other.schema.json#/$defs/foo" }`);
    expect(file.messages).to.eql([]);
  });

  test("a file that doesn't exist", async () => {
    const file = await lint(`{ "$schema": "${v1}", "$ref": "missing.schema.json" }`);
    expect(reasons(file)).to.eql([`The reference doesn't find a schema, because '${fromWorkingDirectory("missing.schema.json")}' doesn't exist`]);
  });

  test("a JSON Pointer into another file that finds nothing", async () => {
    const file = await lint(`{ "$schema": "${v1}", "$ref": "other.schema.json#/$defs/bar" }`);
    // A file's location is relative to the working directory, so it doesn't
    // reveal where the file is
    expect(reasons(file)).to.eql([`The reference doesn't find a schema, because there's no 'bar' in '${fromWorkingDirectory("other.schema.json")}#/$defs'`]);
  });

  test("a file that isn't a schema", async () => {
    const file = await lint(`{ "$schema": "${v1}", "$ref": "plain.json" }`);
    expect(reasons(file)).toEqual([expect.stringContaining("isn't a schema")]);
  });

  test("a schema with problems of its own isn't reported", async () => {
    const file = await lint(`{ "$schema": "${v1}", "$ref": "invalid.schema.json" }`);
    expect(file.messages).to.eql([]);
  });

  test("a URL that can't be retrieved isn't reported", async () => {
    const file = await lint(`{ "$schema": "${v1}", "$ref": "https://example.com/schema" }`);
    expect(file.messages).to.eql([]);
  });

  test("references in subschemas", async () => {
    const file = await lint(`{ "$schema": "${v1}", "properties": { "foo": { "$ref": "#/$defs/bar" } }, "$defs": {} }`);
    expect(reasons(file)).toEqual([expect.stringContaining("there's no 'bar' in ")]);
  });

  test("a reference in draft-07", async () => {
    const file = await lint(`{ "$schema": "${draft07}", "properties": { "foo": { "$ref": "#/definitions/bar" } }, "definitions": {} }`);
    expect(reasons(file)).toEqual([expect.stringContaining("there's no 'bar' in ")]);
  });

  test("a reference in draft-07 that finds a schema", async () => {
    const file = await lint(`{ "$schema": "${draft07}", "properties": { "foo": { "$ref": "#/definitions/bar" } }, "definitions": { "bar": true } }`);
    expect(file.messages).to.eql([]);
  });

  test("what's missing at the root of the schema", async () => {
    const file = await lint(`{ "$schema": "${v1}", "$ref": "#/$defs/foo" }`);
    expect(reasons(file)).to.eql(["The reference doesn't find a schema, because there's no '$defs' in this schema"]);
  });

  test("a name that's escaped", async () => {
    const file = await lint(`{ "$schema": "${v1}", "$ref": "#/$defs/a~1b%5Ec", "$defs": {} }`);
    expect(reasons(file)).to.eql(["The reference doesn't find a schema, because there's no 'a/b^c' in '#/$defs'"]);
  });

  test("an item, or something in a boolean", async () => {
    const file = await lint(`{ "$schema": "${v1}", "allOf": [{ "$ref": "#/allOf/2" }, true, { "$ref": "#/allOf/1/x" }, { "$ref": "#/allOf/9" }] }`);
    expect(reasons(file)).to.eql([
      "The reference doesn't find a schema, because nothing inside '#/allOf/1' can be found",
      "The reference doesn't find a schema, because there's no '9' in '#/allOf'"
    ]);
  });

  test("something in an embedded schema", async () => {
    const embedded = `{ "$id": "https://example.com/e", "$defs": { "b": { "$ref": "#/$defs/c" } } }`;
    const file = await lint(`{ "$schema": "${v1}", "$ref": "https://example.com/e#/$defs/a", "$defs": { "e": ${embedded} } }`);
    expect(reasons(file)).to.eql([
      "The reference doesn't find a schema, because there's no 'a' in 'https://example.com/e#/$defs'",
      "The reference doesn't find a schema, because there's no 'c' in '#/$defs'"
    ]);
  });

  test("something next to a $ref in draft-07", async () => {
    const file = await lint(`{ "$schema": "${draft07}", "properties": { "a": { "$ref": "#/properties/b/definitions/c" }, "b": { "$ref": "#", "definitions": { "c": {} } } } }`);
    expect(reasons(file)).to.eql(["The reference doesn't find a schema, because everything next to the '$ref' in '#/properties/b' is ignored"]);
    const root = await lint(`{ "$schema": "${draft07}", "$ref": "#/definitions/a", "definitions": { "a": {} } }`);
    expect(reasons(root)).to.eql(["The reference doesn't find a schema, because everything next to the '$ref' in this schema is ignored"]);
  });

  test("it can be turned off with a configuration comment", async () => {
    const file = await lint(`{ "$schema": "${v1}", "$comment": "json-schema-lint-disable reference-without-target", "$ref": "#/$defs/bar" }`);
    expect(file.messages).to.eql([]);
  });

  describe("a reference that isn't to a schema", () => {
    /** @type (json: string) => Promise<VFile> */
    const lintOther = async (json) => {
      const file = new VFile({ path: join(directory, "a.schema.json"), value: json });
      await linter()
        .use(otherReferences)
        .use(referenceWithoutTarget)
        .process(file);
      return file;
    };

    test("isn't reported, whatever it finds", async () => {
      const file = await lintOther(`{
        "$schema": "${v1}",
        "x-uses": [
          { "$ref": "#/x-things/a" },
          { "$ref": "#/x-things/nope" },
          { "$ref": "plain.json" },
          { "$ref": "missing.json" },
          { "$ref": "#" }
        ],
        "x-things": { "a": {} }
      }`);
      expect(file.messages).to.eql([]);
    });

    test("a reference to a schema that finds the same thing is reported", async () => {
      const file = await lintOther(`{
        "$schema": "${v1}",
        "$ref": "#/x-things/a",
        "x-uses": { "$ref": "#/x-things/a" },
        "x-things": { "a": {} }
      }`);
      expect(reasons(file)).toEqual([expect.stringContaining("isn't a schema")]);
      expect(file.messages[0].place).toMatchObject({ start: { line: 3 } });
    });

    test("it isn't a schema that a reference to a schema can find", async () => {
      const file = await lintOther(`{
        "$schema": "${v1}",
        "$ref": "#/x-uses",
        "x-uses": { "$ref": "#/x-things/a" },
        "x-things": { "a": {} }
      }`);
      expect(reasons(file)).toEqual([expect.stringContaining("isn't a schema")]);
    });
  });
});
