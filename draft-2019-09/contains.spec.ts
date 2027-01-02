import { describe, test, expect, afterEach } from "vitest";
import { registerSchema, unregisterSchema, validate } from "./index.js";


// `unevaluatedItems` reads the annotations of `items` and `additionalItems` in 2019-09. It reads `contains` from
// 2020-12 on, so here the items that pass `contains` are still unevaluated.
describe("contains with unevaluatedItems in 2019-09", () => {
  const schemaUri = "https://example.com/contains";
  const dialectId = "https://json-schema.org/draft/2019-09/schema";

  afterEach(() => {
    unregisterSchema(schemaUri);
  });

  test("an item that passes contains isn't evaluated", async () => {
    registerSchema({ contains: { type: "string" }, unevaluatedItems: false }, schemaUri, dialectId);
    const check = await validate(schemaUri);

    expect(check([]).valid).to.equal(false);
    expect(check(["a"]).valid).to.equal(false);
  });

  test("an item that passes contains in a subschema isn't evaluated", async () => {
    registerSchema({
      allOf: [{ contains: { type: "string" } }],
      unevaluatedItems: { type: "number" }
    }, schemaUri, dialectId);
    const check = await validate(schemaUri);

    expect(check(["a", 1]).valid).to.equal(false);
    expect(check([1]).valid).to.equal(false);
  });

  test("items still evaluates the items", async () => {
    registerSchema({ items: [true], contains: { type: "string" }, unevaluatedItems: false }, schemaUri, dialectId);
    const check = await validate(schemaUri);

    expect(check(["a"]).valid).to.equal(true);
    expect(check(["a", "b"]).valid).to.equal(false);
  });

  test("minContains and maxContains still apply", async () => {
    registerSchema({ contains: { type: "string" }, minContains: 2, maxContains: 3 }, schemaUri, dialectId);
    const check = await validate(schemaUri);

    expect(check(["a"]).valid).to.equal(false);
    expect(check(["a", "b"]).valid).to.equal(true);
    expect(check(["a", "b", "c", "d"]).valid).to.equal(false);
    expect(check([1, 2]).valid).to.equal(false);
  });

  test("minContains 0 passes without a match", async () => {
    registerSchema({ contains: { type: "string" }, minContains: 0 }, schemaUri, dialectId);
    const check = await validate(schemaUri);

    expect(check([1]).valid).to.equal(true);
  });
});
