import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import missingSibling from "./missing-sibling.js";

const v1 = "https://json-schema.org/v1";
const draft2020 = "https://json-schema.org/draft/2020-12/schema";
const draft2019 = "https://json-schema.org/draft/2019-09/schema";
const draft07 = "http://json-schema.org/draft-07/schema#";
const draft06 = "http://json-schema.org/draft-06/schema#";
const draft04 = "http://json-schema.org/draft-04/schema#";

describe("missing-sibling", () => {
  test("then without if", async () => {
    const json = `{ "$schema": "${v1}", "then": { "minLength": 1 } }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql(["'then' has no effect without 'if'"]);
    expect(file.messages[0].ruleId).to.equal("missing-sibling");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    const keyword = `"then": { "minLength": 1 }`;
    const offset = json.indexOf(keyword);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: offset + 1, offset },
      end: { line: 1, column: offset + keyword.length + 1, offset: offset + keyword.length }
    });
  });

  test("each keyword, in the dialects that have it", async () => {
    for (const [keyword, sibling, dialects, others] of /** @type const */ ([
      [`"then": {}`, `"if": {}`, [v1, draft2020, draft2019, draft07], [draft06, draft04]],
      [`"else": {}`, `"if": {}`, [v1, draft2020, draft2019, draft07], [draft06, draft04]],
      [`"minContains": 1`, `"contains": {}`, [v1, draft2020, draft2019], [draft07, draft06, draft04]],
      [`"maxContains": 1`, `"contains": {}`, [v1, draft2020, draft2019], [draft07, draft06, draft04]],
      [`"contentSchema": {}`, `"contentMediaType": "application/json"`, [v1, draft2020, draft2019], [draft07, draft06, draft04]],
      [`"additionalItems": {}`, `"items": [{}]`, [draft2019, draft07, draft06, draft04], [draft2020]]
    ])) {
      const [name, siblingName] = [keyword, sibling].map((text) => text.split(`"`)[1]);
      for (const dialect of dialects) {
        expect(await reasons(`{ "$schema": "${dialect}", ${keyword} }`), `${keyword} in ${dialect}`).to.eql([`'${name}' has no effect without '${siblingName}'`]);
        expect(await reasons(`{ "$schema": "${dialect}", ${keyword}, ${sibling} }`), `${keyword} with ${sibling} in ${dialect}`).to.eql([]);
      }
      for (const dialect of others) {
        expect(await reasons(`{ "$schema": "${dialect}", ${keyword} }`), `${keyword} in ${dialect}`).to.eql([]);
      }
    }
  });

  test("each keyword is reported", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "else": true, "maxContains": 2, "then": true, "minContains": 1 }`)).to.eql([
      "'else' has no effect without 'if'",
      "'maxContains' has no effect without 'contains'",
      "'then' has no effect without 'if'",
      "'minContains' has no effect without 'contains'"
    ]);
  });

  test("a sibling that isn't enough", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "contentEncoding": "base64", "contentSchema": true }`)).to.eql([
      "'contentSchema' has no effect without 'contentMediaType'"
    ]);
  });

  test("a sibling in a different schema", async () => {
    expect(await reasons(`{ "$schema": "${draft2020}", "allOf": [{ "if": true }], "then": true }`)).to.eql(["'then' has no effect without 'if'"]);
  });

  test("additionalItems when items is a schema", async () => {
    const reason = "'additionalItems' has no effect when 'items' is a schema, not an array of schemas";
    expect(await reasons(`{ "$schema": "${draft07}", "items": { "type": "number" }, "additionalItems": false }`)).to.eql([reason]);
    expect(await reasons(`{ "$schema": "${draft07}", "items": true, "additionalItems": false }`)).to.eql([reason]);
    expect(await reasons(`{ "$schema": "${draft07}", "items": { "$ref": "#/definitions/a" }, "additionalItems": false, "definitions": { "a": {} } }`)).to.eql([reason]);
  });

  test("additionalItems when items isn't a schema or an array", async () => {
    expect(await reasons(`{ "$schema": "${draft07}", "items": 3, "additionalItems": false }`)).to.eql(["Expected a schema or an array"]);
  });

  test("in a subschema", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "properties": { "foo": { "then": true } } }`)).to.eql(["'then' has no effect without 'if'"]);
  });

  test("properties named like the keywords", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "properties": { "then": true, "contentSchema": true } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft07}", "properties": { "additionalItems": false } }`)).to.eql([]);
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(missingSibling)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
