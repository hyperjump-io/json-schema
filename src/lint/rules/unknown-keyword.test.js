import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import unknownKeyword from "./unknown-keyword.js";

/**
 * @import { UnknownKeywordOptions } from "./unknown-keyword.d.ts"
 */

const v1 = "https://json-schema.org/v1";
const draft04 = "http://json-schema.org/draft-04/schema#";
const draft07 = "http://json-schema.org/draft-07/schema#";
const draft202012 = "https://json-schema.org/draft/2020-12/schema";

describe("unknown-keyword", () => {
  test("a misspelled keyword", async () => {
    const file = await lint(`{ "$schema": "${draft202012}", "properites": {} }`);
    expect(file.messages.map((message) => message.reason)).to.eql([
      "'properites' isn't a keyword in this dialect. Did you mean 'properties'?"
    ]);
    expect(file.messages[0].ruleId).to.equal("unknown-keyword");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: 62, offset: 61 },
      end: { line: 1, column: 78, offset: 77 }
    });
  });

  test("in every dialect where unknown keywords are allowed", async () => {
    expect(await reasons(`{ "$schema": "${draft07}", "minLenght": 1 }`)).to.eql([
      "'minLenght' isn't a keyword in this dialect. Did you mean 'minLength'?"
    ]);
    expect(await reasons(`{ "$schema": "${draft04}", "Required": ["a"] }`)).to.eql([
      "'Required' isn't a keyword in this dialect. Did you mean 'required'?"
    ]);
  });

  test("a keyword from another dialect", async () => {
    expect(await reasons(`{ "$schema": "${draft07}", "unevaluatedProperties": false }`)).to.eql([
      "'unevaluatedProperties' isn't a keyword in this dialect"
    ]);
  });

  test("a keyword that's called something else in another dialect", async () => {
    const draft201909 = "https://json-schema.org/draft/2019-09/schema";
    /** @type [dialect: string, name: string, value: unknown, suggestion: string][] */
    const cases = [
      [draft202012, "definitions", {}, "'$defs'"],
      [draft201909, "definitions", {}, "'$defs'"],
      [draft07, "$defs", {}, "'definitions'"],
      [draft04, "$defs", {}, "'definitions'"],
      [draft202012, "dependencies", {}, "'dependentRequired' or 'dependentSchemas'"],
      [draft07, "dependentRequired", {}, "'dependencies'"],
      [draft07, "dependentSchemas", {}, "'dependencies'"],
      [draft202012, "$recursiveRef", "#", "'$dynamicRef'"],
      [draft202012, "$recursiveAnchor", true, "'$dynamicAnchor'"],
      [draft201909, "$dynamicRef", "#a", "'$recursiveRef'"],
      [draft201909, "$dynamicAnchor", "a", "'$recursiveAnchor'"],
      [draft202012, "additionalItems", false, "'items'"],
      [draft07, "prefixItems", [], "'items'"]
    ];
    for (const [dialect, name, value, suggestion] of cases) {
      expect(await reasons(JSON.stringify({ $schema: dialect, [name]: value }))).to.eql([
        `'${name}' isn't a keyword in this dialect. Did you mean ${suggestion}?`
      ]);
    }

    // It doesn't have either one
    expect(await reasons(`{ "$schema": "${draft07}", "$dynamicRef": "#a" }`)).to.eql(["'$dynamicRef' isn't a keyword in this dialect"]);
  });

  test("definitions in an embedded resource in another dialect", async () => {
    expect(await reasons(`{
      "$schema": "${draft202012}",
      "$defs": {
        "foo": { "$schema": "${draft07}", "$id": "https://example.com/foo", "definitions": {}, "$defs": {} }
      }
    }`)).to.eql(["'$defs' isn't a keyword in this dialect. Did you mean 'definitions'?"]);
  });

  test("nothing close", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "markdownDescription": "a" }`)).to.eql([
      "'markdownDescription' isn't a keyword in this dialect"
    ]);
  });

  test("names that start with x-", async () => {
    for (const dialect of [v1, draft202012, draft07, draft04]) {
      expect(await reasons(`{ "$schema": "${dialect}", "x-internal": true }`)).to.eql([]);
    }
  });

  test("in a subschema", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "properties": { "foo": { "tpye": "string" } } }`)).to.eql([
      "'tpye' isn't a keyword in this dialect. Did you mean 'type'?"
    ]);
  });

  test("ignored names", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "markdownDescription": "a", "tsType": "Foo", "foo": 1 }`, { ignore: ["markdownDescription", "tsType"] }))
      .to.eql(["'foo' isn't a keyword in this dialect"]);
  });

  test("$comment in a dialect without it", async () => {
    expect(await reasons(`{ "$schema": "${draft04}", "$comment": "a" }`)).to.eql([]);
  });

  test("v1, where the resolver reports them", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "properites": {} }`)).to.eql([
      "'properites' isn't a keyword in the 'https://json-schema.org/v1' dialect. Did you mean 'properties'?"
    ]);
    expect(await reasons(`{ "$schema": "${v1}", "definitions": {} }`)).to.eql([
      "'definitions' isn't a keyword in the 'https://json-schema.org/v1' dialect. Did you mean '$defs'?"
    ]);
  });

  test("properties named like keywords", async () => {
    expect(await reasons(`{ "$schema": "${draft202012}", "properties": { "foo": {} }, "$defs": { "bar": {} } }`)).to.eql([]);
  });

  test("a draft-07 reference's siblings", async () => {
    expect(await reasons(`{ "$schema": "${draft07}", "properties": { "a": { "$ref": "#", "foo": 1 } } }`)).to.eql([]);
  });
});

/** @type (json: string, options?: UnknownKeywordOptions) => Promise<VFile> */
const lint = async (json, options) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(unknownKeyword, options && ["warn", options])
    .process(file);
  return file;
};

/** @type (json: string, options?: UnknownKeywordOptions) => Promise<string[]> */
const reasons = async (json, options) => (await lint(json, options)).messages.map((message) => message.reason);
