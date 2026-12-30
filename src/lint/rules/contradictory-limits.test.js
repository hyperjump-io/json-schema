import { describe, test, expect } from "vitest";
import { VFile } from "vfile";
import { linter } from "../test-linter.js";
import contradictoryLimits from "./contradictory-limits.js";

const v1 = "https://json-schema.org/v1";
const draft04 = "http://json-schema.org/draft-04/schema#";
const draft07 = "http://json-schema.org/draft-07/schema#";
const draft2020 = "https://json-schema.org/draft/2020-12/schema";

describe("contradictory-limits", () => {
  test("minimum greater than maximum", async () => {
    const json = `{ "$schema": "${v1}", "minimum": 10, "maximum": 5 }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql(["'minimum' is greater than 'maximum', so no number is valid"]);
    expect(file.messages[0].ruleId).to.equal("contradictory-limits");
    expect(file.messages[0].source).to.equal("json-schema-lint");
    expect(file.messages[0].fatal).to.equal(false);
    const offset = json.indexOf(`"maximum"`);
    expect(file.messages[0].place).to.eql({
      start: { line: 1, column: offset + 1, offset },
      end: { line: 1, column: offset + 13, offset: offset + 12 }
    });
  });

  test("the message is on whichever comes second", async () => {
    const json = `{ "$schema": "${v1}", "maximum": 5, "minimum": 10 }`;
    const file = await lint(json);
    expect(/** @type any */ (file.messages[0].place).start.offset).to.equal(json.indexOf(`"minimum"`));
  });

  test("equal inclusive limits allow one number", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "minimum": 5, "maximum": 5 }`)).to.eql([]);
  });

  test("equal limits where one is exclusive", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "exclusiveMinimum": 5, "maximum": 5 }`))
      .to.eql(["'exclusiveMinimum' is equal to 'maximum', so no number is valid"]);
    expect(await reasons(`{ "$schema": "${v1}", "exclusiveMinimum": 5, "exclusiveMaximum": 5 }`))
      .to.eql(["'exclusiveMinimum' is equal to 'exclusiveMaximum', so no number is valid"]);
  });

  test("exclusive limits", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "exclusiveMinimum": 100, "exclusiveMaximum": 50 }`))
      .to.eql(["'exclusiveMinimum' is greater than 'exclusiveMaximum', so no number is valid"]);
  });

  test("the tightest limits are compared", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "minimum": 1, "exclusiveMinimum": 8, "maximum": 6, "exclusiveMaximum": 10 }`))
      .to.eql(["'exclusiveMinimum' is greater than 'maximum', so no number is valid"]);
    expect(await reasons(`{ "$schema": "${v1}", "minimum": 5, "exclusiveMinimum": 5, "maximum": 5 }`))
      .to.eql(["'exclusiveMinimum' is equal to 'maximum', so no number is valid"]);
    expect(await reasons(`{ "$schema": "${v1}", "minimum": 1, "exclusiveMinimum": 0, "maximum": 6 }`)).to.eql([]);
  });

  test("draft-04", async () => {
    expect(await reasons(`{ "$schema": "${draft04}", "minimum": 10, "maximum": 5 }`))
      .to.eql(["'minimum' is greater than 'maximum', so no number is valid"]);
    expect(await reasons(`{ "$schema": "${draft04}", "minimum": 5, "exclusiveMinimum": true, "maximum": 5 }`))
      .to.eql(["'minimum' with 'exclusiveMinimum' is equal to 'maximum', so no number is valid"]);
    expect(await reasons(`{ "$schema": "${draft04}", "minimum": 5, "exclusiveMinimum": false, "maximum": 5 }`)).to.eql([]);
  });

  test("counts", async () => {
    expect(await reasons(`{
      "$schema": "${v1}",
      "minLength": 3, "maxLength": 2,
      "minItems": 5, "maxItems": 4,
      "minProperties": 3, "maxProperties": 2,
      "contains": {}, "minContains": 3, "maxContains": 2
    }`)).to.eql([
      "'minLength' is greater than 'maxLength', so no string is valid",
      "'minItems' is greater than 'maxItems', so no array is valid",
      "'minProperties' is greater than 'maxProperties', so no object is valid",
      "'minContains' is greater than 'maxContains', so no array is valid"
    ]);
  });

  test("contains limits in any order", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "maxContains": 2, "contains": {}, "minContains": 3 }`))
      .to.eql(["'minContains' is greater than 'maxContains', so no array is valid"]);
  });

  test("maxContains less than what contains requires without minContains", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "contains": {}, "maxContains": 0 }`))
      .to.eql(["'maxContains' is 0, but 'contains' requires at least 1 matching item, so no array is valid"]);
    expect(await reasons(`{ "$schema": "${v1}", "contains": {}, "minContains": 1, "maxContains": 0 }`))
      .to.eql(["'maxContains' is 0, but 'contains' requires at least 1 matching item, so no array is valid"]);
    expect(await reasons(`{ "$schema": "${v1}", "contains": {}, "minContains": 0, "maxContains": 0 }`)).to.eql([]);
  });

  test("equal counts", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "minLength": 2, "maxLength": 2 }`)).to.eql([]);
  });

  test("more required properties than maxProperties allows", async () => {
    const json = `{ "$schema": "${v1}", "maxProperties": 1, "required": ["a", "b"] }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql([
      "2 properties are required, but 'maxProperties' allows at most 1, so no object is valid",
      "'required' requires 2 properties, but 'maxProperties' allows at most 1, so no object is valid"
    ]);
    expect(file.messages[0].column).to.equal(json.indexOf(`"maxProperties"`) + 1);
    expect(file.messages[1].column).to.equal(json.indexOf(`"required"`) + 1);
  });

  test("one required property when maxProperties is 0", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "maxProperties": 0, "required": ["a"] }`)).to.eql([
      "1 property is required, but 'maxProperties' allows at most 0, so no object is valid",
      "'required' requires 1 property, but 'maxProperties' allows at most 0, so no object is valid"
    ]);
  });

  test("as many required properties as maxProperties allows", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "required": ["a", "b"], "maxProperties": 2 }`)).to.eql([]);
  });

  test("required and maxProperties in draft-04", async () => {
    expect(await reasons(`{ "$schema": "${draft04}", "required": ["a", "b"], "maxProperties": 1 }`)).to.eql([
      "'required' requires 2 properties, but 'maxProperties' allows at most 1, so no object is valid",
      "2 properties are required, but 'maxProperties' allows at most 1, so no object is valid"
    ]);
  });

  test("any keyword that requires properties", async () => {
    const json = `{ "$schema": "${v1}", "properties": { "a": {}, "b": {} }, "requireAllExcept": [], "maxProperties": 1 }`;
    expect(await reasons(json)).to.eql([
      "'requireAllExcept' requires 2 properties, but 'maxProperties' allows at most 1, so no object is valid",
      "2 properties are required, but 'maxProperties' allows at most 1, so no object is valid"
    ]);
  });

  test("every keyword that requires some of the properties names the others", async () => {
    const json = `{ "$schema": "${v1}", "properties": { "a": {}, "b": {} }, "required": ["a", "c"], "requireAllExcept": [], "maxProperties": 2 }`;
    expect(await reasons(json)).to.eql([
      "'required' and 'requireAllExcept' require 3 properties, but 'maxProperties' allows at most 2, so no object is valid",
      "'requireAllExcept' and 'required' require 3 properties, but 'maxProperties' allows at most 2, so no object is valid",
      "3 properties are required, but 'maxProperties' allows at most 2, so no object is valid"
    ]);
  });

  test("dependencies on required properties", async () => {
    const json = `{ "$schema": "${v1}", "required": ["a"], "dependentRequired": { "a": ["b"], "b": ["c"], "x": ["y", "z"] }, "maxProperties": 2 }`;
    expect(await reasons(json)).to.eql([
      "'required' and 'dependentRequired' require 3 properties, but 'maxProperties' allows at most 2, so no object is valid",
      "'dependentRequired' and 'required' require 3 properties, but 'maxProperties' allows at most 2, so no object is valid",
      "3 properties are required, but 'maxProperties' allows at most 2, so no object is valid"
    ]);
  });

  test("a dependency on a property that isn't required", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "dependentRequired": { "a": ["b", "c"] }, "maxProperties": 2 }`)).to.eql([]);
  });

  test("schemas applied to the same object", async () => {
    const json = `{
      "$schema": "${draft2020}",
      "required": ["a"],
      "allOf": [{ "$ref": "#/$defs/b" }],
      "dependentSchemas": { "a": { "required": ["d"] } },
      "$defs": { "b": { "required": ["b", "c"], "$ref": "#" } },
      "maxProperties": 3
    }`;
    expect(await reasons(json)).to.eql([
      "'required', 'allOf', and 'dependentSchemas' require 4 properties, but 'maxProperties' allows at most 3, so no object is valid",
      "'allOf', 'required', and 'dependentSchemas' require 4 properties, but 'maxProperties' allows at most 3, so no object is valid",
      "'dependentSchemas', 'required', and 'allOf' require 4 properties, but 'maxProperties' allows at most 3, so no object is valid",
      "4 properties are required, but 'maxProperties' allows at most 3, so no object is valid"
    ]);
  });

  test("a dependency that's a schema", async () => {
    const json = `{ "$schema": "${draft07}", "required": ["a"], "dependencies": { "a": ["b"], "b": { "required": ["c"] } }, "maxProperties": 2 }`;
    expect(await reasons(json)).to.have.length(3);
  });

  test("schemas that don't all have to pass", async () => {
    // Whichever passes adds a property
    expect(await reasons(`{ "$schema": "${draft2020}", "required": ["a"], "anyOf": [{ "required": ["b"] }, { "required": ["c"] }], "maxProperties": 1 }`)).to.eql([
      "'required' and 'anyOf' require at least 2 properties, but 'maxProperties' allows at most 1, so no object is valid",
      "'anyOf' and 'required' require at least 2 properties, but 'maxProperties' allows at most 1, so no object is valid",
      "at least 2 properties are required, but 'maxProperties' allows at most 1, so no object is valid"
    ]);
    expect(await reasons(`{ "$schema": "${draft2020}", "required": ["a"], "anyOf": [{ "required": ["b"] }, true], "maxProperties": 1 }`)).to.eql([
      "2 properties are required, but 'maxProperties' allows at most 1, so no object matches 'anyOf/0'"
    ]);
  });

  test("if, then, and else", async () => {
    const json = `{ "$schema": "${draft2020}", "if": { "required": ["a"] }, "then": { "required": ["b"] }, "else": { "required": ["c", "d"] }, "maxProperties": 1 }`;
    expect(await reasons(json)).to.eql([
      "'if', 'then', and 'else' require at least 2 properties, but 'maxProperties' allows at most 1, so no object is valid",
      "'then', 'if', and 'else' require at least 2 properties, but 'maxProperties' allows at most 1, so no object is valid",
      "'else', 'if', and 'then' require at least 2 properties, but 'maxProperties' allows at most 1, so no object is valid",
      "at least 2 properties are required, but 'maxProperties' allows at most 1, so no object is valid"
    ]);
  });

  test("a value that doesn't fit its keyword isn't a limit", async () => {
    // The resolver reports the values
    /** @type (json: string) => Promise<string[]> */
    const ruleReasons = async (json) => (await lint(json)).messages
      .filter((message) => message.ruleId === "contradictory-limits")
      .map((message) => message.reason);
    expect(await ruleReasons(`{ "$schema": "${v1}", "minimum": "x", "maximum": 1 }`)).to.eql([]);
    expect(await ruleReasons(`{ "$schema": "${v1}", "minimum": 5, "maximum": 1, "properties": [1, 2], "required": "a" }`))
      .to.eql(["'minimum' is greater than 'maximum', so no number is valid"]);
  });

  test("minContains and maxContains without contains", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "minContains": 3, "maxContains": 2 }`)).to.eql([]);
  });

  test("limits in different schemas", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "minimum": 10, "properties": { "foo": { "maximum": 5 } } }`)).to.eql([]);
  });

  test("in a subschema", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "properties": { "foo": { "minimum": 10, "maximum": 5 } } }`)).to.have.length(1);
  });

  test("a limit in allOf", async () => {
    const json = `{ "$schema": "${v1}", "minimum": 5, "allOf": [{ "maximum": 3 }] }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql(["'minimum' is greater than 'maximum' in 'allOf', so no number is valid"]);
    expect(/** @type any */ (file.messages[0].place).start.offset).to.equal(json.indexOf(`"allOf"`));
  });

  test("a limit behind $ref", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "minimum": 5, "$ref": "#/$defs/max", "$defs": { "max": { "maximum": 3 } } }`))
      .to.eql(["'minimum' is greater than 'maximum' in '$ref', so no number is valid"]);
  });

  test("limits in different schemas in allOf", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "allOf": [{ "minLength": 5 }, { "maxLength": 3 }] }`))
      .to.eql(["'minLength' in 'allOf' is greater than 'maxLength' in 'allOf', so no string is valid"]);
  });

  test("a schema applied in allOf through another", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "minimum": 5, "allOf": [{ "$ref": "#/$defs/max" }], "$defs": { "max": { "maximum": 3 } } }`))
      .to.eql(["'minimum' is greater than 'maximum' in 'allOf', so no number is valid"]);
  });

  test("limits in the same applied schema are reported there", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "allOf": [{ "minimum": 5, "maximum": 3 }] }`))
      .to.eql(["'minimum' is greater than 'maximum', so no number is valid"]);
    expect(await reasons(`{ "$schema": "${v1}", "allOf": [{ "minimum": 5, "allOf": [{ "maximum": 3 }] }] }`))
      .to.eql(["'minimum' is greater than 'maximum' in 'allOf', so no number is valid"]);
  });

  test("schemas that don't have to pass aren't limits", async () => {
    // One in `anyOf` only says what doesn't match it
    expect(await reasons(`{ "$schema": "${v1}", "minimum": 5, "anyOf": [{ "maximum": 3 }, { "type": "string" }] }`)).to.eql([
      "'minimum' is greater than 'maximum' in 'anyOf/0', so no number matches 'anyOf/0'"
    ]);
    expect(await reasons(`{ "$schema": "${v1}", "minimum": 5, "not": { "maximum": 3 } }`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${v1}", "minimum": 5, "if": { "type": "integer" }, "then": { "maximum": 3 } }`)).to.eql([]);
  });

  test("a schema that applies itself", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "minimum": 5, "allOf": [{ "$ref": "#" }] }`)).to.eql([]);
  });

  test("maxProperties in an applied schema is only compared there", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "allOf": [{ "maxProperties": 1, "required": ["a", "b"] }] }`)).to.have.length(2);
  });

  test("maxProperties in an applied schema with what others require", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "allOf": [{ "maxProperties": 1 }, { "required": ["a", "b"] }] }`)).to.eql([
      "2 properties are required, but 'maxProperties' in 'allOf' allows at most 1, so no object is valid"
    ]);
    expect(await reasons(`{ "$schema": "${v1}", "required": ["a", "b"], "$ref": "#/$defs/a", "$defs": { "a": { "maxProperties": 1 } } }`)).to.eql([
      "'required' requires 2 properties, but 'maxProperties' in '$ref' allows at most 1, so no object is valid",
      "2 properties are required, but 'maxProperties' in '$ref' allows at most 1, so no object is valid"
    ]);
    expect(await reasons(`{ "$schema": "${v1}", "required": ["a"], "allOf": [{ "maxProperties": 1 }] }`)).to.eql([]);
  });

  test("limits with no integer or multiple between them", async () => {
    /** @type (keywords: string) => Promise<string[]> */
    const inSchema = (keywords) => reasons(`{ "$schema": "${draft2020}", ${keywords} }`);

    expect(await inSchema(`"type": "integer", "exclusiveMinimum": 0, "exclusiveMaximum": 1`)).to.eql(["No integer is between 'exclusiveMinimum' and 'exclusiveMaximum', so no integer is valid"]);
    expect(await inSchema(`"multipleOf": 10, "minimum": 1, "maximum": 9`)).to.eql(["No multiple of 10 is between 'minimum' and 'maximum', so no number is valid"]);
    expect(await inSchema(`"type": "integer", "multipleOf": 1.5, "minimum": 1, "maximum": 2`)).to.eql(["No integer that's a multiple of 1.5 is between 'minimum' and 'maximum', so no integer is valid"]);
    expect(await inSchema(`"multipleOf": 5, "allOf": [{ "multipleOf": 7 }], "minimum": 1, "maximum": 30`)).to.eql(["No multiple of 5 and 7 is between 'minimum' and 'maximum', so no number is valid"]);
    expect(await inSchema(`"type": "integer", "$ref": "#/$defs/a", "$defs": { "a": { "exclusiveMinimum": 0, "exclusiveMaximum": 1 } }`)).to.eql(["No integer is between 'exclusiveMinimum' in '$ref' and 'exclusiveMaximum' in '$ref', so no integer is valid"]);
    // It's reported where it is
    expect(await inSchema(`"$ref": "#/$defs/a", "$defs": { "a": { "type": "integer", "exclusiveMinimum": 0, "exclusiveMaximum": 1 } }`)).to.have.length(1);
    // Only what's wrong with the limits is reported
    expect(await inSchema(`"type": "integer", "minimum": 5, "maximum": 1`)).to.eql(["'minimum' is greater than 'maximum', so no number is valid"]);

    expect(await inSchema(`"type": "integer", "minimum": 0, "exclusiveMaximum": 1`)).to.eql([]);
    expect(await inSchema(`"type": ["integer", "number"], "exclusiveMinimum": 0, "exclusiveMaximum": 1`)).to.eql([]);
    expect(await inSchema(`"multipleOf": 10, "minimum": 0, "maximum": 9`)).to.eql([]);
    expect(await inSchema(`"multipleOf": 0.1, "exclusiveMinimum": 0.1, "exclusiveMaximum": 0.3`)).to.eql([]);
    expect(await inSchema(`"multipleOf": 10, "minimum": 1`)).to.eql([]);
  });

  test("minItems with items that aren't allowed", async () => {
    /** @type (keywords: string, dialect?: string) => Promise<string[]> */
    const inSchema = (keywords, dialect = draft2020) => reasons(`{ "$schema": "${dialect}", ${keywords} }`);

    expect(await inSchema(`"prefixItems": [{}, {}], "items": false, "minItems": 3`)).to.eql(["'minItems' is 3, but 'items' allows at most 2 items, so no array is valid"]);
    expect(await inSchema(`"prefixItems": [{}, false], "minItems": 2`)).to.eql(["'minItems' is 2, but 'prefixItems' allows at most 1 item, so no array is valid"]);
    expect(await inSchema(`"items": false, "minItems": 1`)).to.eql(["'minItems' is 1, but 'items' allows no items, so no array is valid"]);
    expect(await inSchema(`"items": [{}], "additionalItems": false, "minItems": 2`, draft07)).to.eql(["'minItems' is 2, but 'additionalItems' allows at most 1 item, so no array is valid"]);
    expect(await inSchema(`"minItems": 2, "$ref": "#/$defs/a", "$defs": { "a": { "prefixItems": [{}], "items": false } }`)).to.eql(["'minItems' is 2, but 'items' in '$ref' allows at most 1 item, so no array is valid"]);
    expect(await inSchema(`"$ref": "#/$defs/a", "$defs": { "a": { "minItems": 1, "items": false } }`)).to.have.length(1);

    expect(await inSchema(`"prefixItems": [{}, {}], "items": false, "minItems": 2`)).to.eql([]);
    expect(await inSchema(`"prefixItems": [{}], "items": { "type": "string" }, "minItems": 2`)).to.eql([]);
    expect(await inSchema(`"anyOf": [{ "items": false }, {}], "minItems": 2`)).to.eql(["'minItems' is 2, but 'items' in 'anyOf/0' allows no items, so no array matches 'anyOf/0'"]);
  });

  test("contains with fewer items allowed than have to match", async () => {
    /** @type (keywords: string) => Promise<string[]> */
    const inSchema = (keywords) => reasons(`{ "$schema": "${draft2020}", "contains": { "type": "string" }, ${keywords} }`);

    expect(await inSchema(`"minContains": 2, "maxItems": 1`)).to.eql(["'minContains' requires at least 2 matching items, but 'maxItems' allows at most 1, so no array is valid"]);
    expect(await inSchema(`"maxItems": 0`)).to.eql(["'contains' requires at least 1 matching item, but 'maxItems' allows no items, so no array is valid"]);
    expect(await inSchema(`"items": false`)).to.eql(["'contains' requires at least 1 matching item, but 'items' allows no items, so no array is valid"]);
    expect(await inSchema(`"prefixItems": [{}], "items": false, "minContains": 2`)).to.eql(["'minContains' requires at least 2 matching items, but 'items' allows at most 1, so no array is valid"]);
    expect(await inSchema(`"minContains": 2, "$ref": "#/$defs/a", "$defs": { "a": { "maxItems": 1 } }`)).to.eql(["'minContains' requires at least 2 matching items, but 'maxItems' in '$ref' allows at most 1, so no array is valid"]);
    expect(await inSchema(`"minContains": 2, "anyOf": [{ "maxItems": 1 }, {}]`)).to.eql(["'minContains' requires at least 2 matching items, but 'maxItems' in 'anyOf/0' allows at most 1, so no array matches 'anyOf/0'"]);

    expect(await inSchema(`"maxItems": 1`)).to.eql([]);
    expect(await inSchema(`"minContains": 0, "maxItems": 0`)).to.eql([]);
    expect(await reasons(`{ "$schema": "${draft2020}", "$ref": "#/$defs/a", "$defs": { "a": { "contains": {}, "maxItems": 0 } } }`)).to.have.length(1);
    expect(await reasons(`{ "$schema": "${draft2020}", "maxItems": 0, "not": { "contains": {} } }`)).to.eql([]);
  });

  test("minProperties with properties that aren't allowed", async () => {
    /** @type (keywords: string) => Promise<string[]> */
    const inSchema = (keywords) => reasons(`{ "$schema": "${draft2020}", ${keywords} }`);

    expect(await inSchema(`"properties": { "a": {}, "b": {} }, "additionalProperties": false, "minProperties": 3`)).to.eql(["'minProperties' is 3, but 'additionalProperties' allows at most 2 properties, so no object is valid"]);
    expect(await inSchema(`"additionalProperties": false, "minProperties": 1`)).to.eql(["'minProperties' is 1, but 'additionalProperties' allows no properties, so no object is valid"]);
    expect(await inSchema(`"properties": { "a": {}, "b": false }, "additionalProperties": false, "minProperties": 2`)).to.eql(["'minProperties' is 2, but 'additionalProperties' and 'properties' allow at most 1 property, so no object is valid"]);
    expect(await inSchema(`"properties": { "a": {} }, "patternProperties": { "^x-": false }, "additionalProperties": false, "minProperties": 2`)).to.eql(["'minProperties' is 2, but 'additionalProperties' and 'patternProperties' allow at most 1 property, so no object is valid"]);
    expect(await inSchema(`"minProperties": 2, "$ref": "#/$defs/a", "$defs": { "a": { "properties": { "a": {} }, "additionalProperties": false } }`)).to.eql(["'minProperties' is 2, but 'additionalProperties' in '$ref' allows at most 1 property, so no object is valid"]);
    // Neither schema's properties are allowed by the other
    expect(await inSchema(`"minProperties": 1, "properties": { "a": {} }, "additionalProperties": false, "allOf": [{ "properties": { "b": {} }, "additionalProperties": false }]`)).to.eql(["'minProperties' is 1, but 'additionalProperties' and 'additionalProperties' in 'allOf' allow no properties, so no object is valid"]);
    expect(await inSchema(`"$ref": "#/$defs/a", "$defs": { "a": { "additionalProperties": false, "minProperties": 1 } }`)).to.have.length(1);

    expect(await inSchema(`"properties": { "a": {}, "b": {} }, "additionalProperties": false, "minProperties": 2`)).to.eql([]);
    expect(await inSchema(`"properties": { "a": {} }, "patternProperties": { "^x-": {} }, "additionalProperties": false, "minProperties": 2`)).to.eql([]);
    expect(await inSchema(`"properties": { "a": {} }, "additionalProperties": { "type": "string" }, "minProperties": 2`)).to.eql([]);
    expect(await inSchema(`"anyOf": [{ "additionalProperties": false }, {}], "minProperties": 2`)).to.eql(["'minProperties' is 2, but 'additionalProperties' in 'anyOf/0' allows no properties, so no object matches 'anyOf/0'"]);
  });

  test("a branch with limits that contradict what's around it", async () => {
    /** @type (keywords: string) => Promise<string[]> */
    const inSchema = (keywords) => reasons(`{ "$schema": "${draft2020}", ${keywords} }`);

    const json = `{ "$schema": "${draft2020}", "minimum": 5, "anyOf": [{ "multipleOf": 2 }, { "maximum": 3 }] }`;
    const file = await lint(json);
    expect(file.messages.map((message) => message.reason)).to.eql(["'minimum' is greater than 'maximum' in 'anyOf/1', so no number matches 'anyOf/1'"]);
    expect(file.messages[0].column).to.equal(json.indexOf(`{ "maximum"`) + 1);

    expect(await inSchema(`"maxLength": 3, "oneOf": [{ "minLength": 5 }, { "pattern": "a" }]`)).to.eql(["'minLength' in 'oneOf/0' is greater than 'maxLength', so no string matches 'oneOf/0'"]);
    expect(await inSchema(`"minimum": 1, "maximum": 9, "anyOf": [{ "multipleOf": 10 }, {}]`)).to.eql(["No multiple of 10 is between 'minimum' and 'maximum', so no number matches 'anyOf/0'"]);
    expect(await inSchema(`"items": false, "anyOf": [{ "minItems": 1 }, {}]`)).to.eql(["'minItems' in 'anyOf/0' is 1, but 'items' allows no items, so no array matches 'anyOf/0'"]);
    expect(await inSchema(`"properties": { "a": {} }, "additionalProperties": false, "anyOf": [{ "minProperties": 2 }, {}]`)).to.eql(["'minProperties' in 'anyOf/0' is 2, but 'additionalProperties' allows at most 1 property, so no object matches 'anyOf/0'"]);
    expect(await inSchema(`"required": ["a"], "maxProperties": 1, "anyOf": [{ "required": ["b"] }, {}]`)).to.eql(["2 properties are required, but 'maxProperties' allows at most 1, so no object matches 'anyOf/0'"]);
    expect(await inSchema(`"minimum": 5, "allOf": [{ "anyOf": [{ "maximum": 3 }, {}] }]`)).to.eql(["'minimum' is greater than 'maximum' in 'anyOf/0' in 'allOf', so no number matches 'anyOf/0' in 'allOf'"]);
  });

  test("a branch is only reported for what's between it and what's around it", async () => {
    /** @type (keywords: string) => Promise<string[]> */
    const inSchema = (keywords) => reasons(`{ "$schema": "${draft2020}", ${keywords} }`);

    // The branch's own
    expect(await inSchema(`"minimum": 4, "anyOf": [{ "minimum": 5, "maximum": 3 }, {}]`)).to.eql(["'minimum' is greater than 'maximum', so no number is valid"]);
    expect(await inSchema(`"required": ["a"], "anyOf": [{ "required": ["b", "c"], "maxProperties": 1 }, {}]`)).to.have.length(2);
    // What's around it
    expect(await inSchema(`"minimum": 5, "maximum": 3, "anyOf": [{ "maximum": 1 }, {}]`)).to.eql(["'minimum' is greater than 'maximum', so no number is valid"]);
    const messages = await inSchema(`"required": ["a", "b"], "maxProperties": 1, "anyOf": [{ "required": ["c"] }, {}]`);
    expect(messages.filter((message) => message.includes("matches"))).to.eql([]);
    expect(messages).not.to.eql([]);
    // Both are in the applied schema
    expect(await inSchema(`"$ref": "#/$defs/a", "$defs": { "a": { "minimum": 5, "anyOf": [{ "maximum": 3 }, {}] } }`)).to.have.length(1);
    expect(await inSchema(`"$ref": "#/$defs/a", "$defs": { "a": { "required": ["a"], "maxProperties": 1, "anyOf": [{ "required": ["b"] }, {}] } }`)).to.have.length(1);

    expect(await inSchema(`"minimum": 5, "anyOf": [{ "maximum": 7 }, { "maximum": 9 }]`)).to.eql([]);
  });

  test("properties named like limits aren't keywords", async () => {
    expect(await reasons(`{ "$schema": "${v1}", "properties": { "minimum": { "const": 10 }, "maximum": { "const": 5 } } }`)).to.eql([]);
  });
});

/** @type (json: string) => Promise<VFile> */
const lint = async (json) => {
  const file = new VFile({ path: "/schemas/a.schema.json", value: json });
  await linter()
    .use(contradictoryLimits)
    .process(file);
  return file;
};

/** @type (json: string) => Promise<string[]> */
const reasons = async (json) => (await lint(json)).messages.map((message) => message.reason);
