import { describe, test, expect } from "vitest";
import { fromJs } from "@hyperjump/browser";
import { fast } from "./fast.js";
import { instrumented } from "./instrumented.js";
import { astInstance, jsInstance } from "./instance.js";
import { schemaReads } from "./kernel.js";

/**
 * @import { Json } from "@hyperjump/browser"
 * @import { Expression, Kernel } from "./kernel.d.ts"
 */

// No built-in keyword lowers to a selector that reads marks anywhere but as
// a whole group, so these are kernels a custom keyword could lower to

/** @type Expression */
const noOtherProperties = { op: "eachProperty", select: { unevaluated: true }, of: { op: "fail" } };
/** @type Expression */
const noOtherItems = { op: "eachItem", unevaluated: true, of: { op: "fail" } };
/** @type Expression */
const propertyA = { op: "property", name: "a", of: { op: "pass" } };
/** @type Expression */
const firstItem = { op: "item", index: 0, of: { op: "pass" } };

describe("an expression that reads marks, where it isn't a whole group", () => {
  test.each(/** @type [string, Expression[], [Json, boolean][]][] */ ([
    ["in any", [propertyA, { op: "any", of: [noOtherProperties, { op: "fail" }] }], [[{ a: 1 }, true], [{ a: 1, b: 2 }, false]]],
    ["in one", [propertyA, { op: "one", of: [noOtherProperties, { op: "fail" }] }], [[{ a: 1 }, true], [{ a: 1, b: 2 }, false]]],
    ["as the condition of cases", [propertyA, { op: "cases", cases: [[noOtherProperties, null]], otherwise: { op: "fail" } }], [[{ a: 1 }, true], [{ a: 1, b: 2 }, false]]],
    ["as the condition of the second of cases", [propertyA, { op: "cases", cases: [[{ op: "fail" }, null], [noOtherProperties, null]], otherwise: { op: "fail" } }], [[{ a: 1 }, true], [{ a: 1, b: 2 }, false]]],
    ["in not", [propertyA, { op: "not", of: noOtherProperties }], [[{ a: 1 }, false], [{ a: 1, b: 2 }, true], [1, false]]],
    ["in not, for items", [firstItem, { op: "not", of: noOtherItems }], [[[1], false], [[1, 2], true]]],
    ["in any in not", [propertyA, { op: "not", of: { op: "any", of: [noOtherProperties, { op: "fail" }] } }], [[{ a: 1 }, false], [{ a: 1, b: 2 }, true]]]
  ]))("%s", (_name, groups, results) => {
    const kernel = kernelOf(groups);
    for (const [instance, expected] of results) {
      expect(evaluations(kernel, instance), JSON.stringify(instance)).to.eql({ fast: expected, value: expected, plugins: expected, ast: expected, annotating: expected, evaluated: expected });
    }
  });

  test("what any and one mark is kept, and what not marks isn't", () => {
    /** @type Expression */
    const propertyB = { op: "property", name: "b", of: { op: "pass" } };
    const marking = kernelOf([propertyA, { op: "any", of: [noOtherProperties, propertyB] }, noOtherProperties]);
    const notMarking = kernelOf([propertyA, { op: "not", of: { op: "not", of: propertyB } }, noOtherProperties]);

    expect(new Set(Object.values(evaluations(marking, { a: 1, b: 2 })))).to.eql(new Set([true]));
    expect(new Set(Object.values(evaluations(notMarking, { a: 1, b: 2 })))).to.eql(new Set([false]));
  });
});

const uri = "https://example.com/marks";

/**
 * A kernel of one schema, with a group for each expression
 *
 * @type (groups: Expression[]) => Kernel
 */
const kernelOf = (groups) => {
  const schema = {
    resource: uri,
    keywords: groups.map((expression, index) => ({ keywordUri: `https://example.com/keyword/${index}`, location: `${uri}#/${index}`, sources: [], expression }))
  };
  /** @type Kernel */
  const kernel = {
    kernel: 1,
    uri: `${uri}#`,
    schemas: { [`${uri}#`]: schema },
    resources: { [uri]: { dynamicAnchors: {} } },
    reads: { evaluated: [], dynamicScope: [] }
  };
  for (const read of schemaReads(schema)) {
    kernel.reads[read].push(`${uri}#`);
  }
  return kernel;
};

const definitions = { keywords: {}, formats: {} };
const plugin = { beforeSchema() {}, afterSchema() {}, beforeKeyword() {}, afterKeyword() {}, annotation() {} };

/**
 * Whether an instance passes, with each evaluator
 *
 * @type (kernel: Kernel, instance: Json) => Record<string, boolean>
 */
const evaluations = (kernel, instance) => ({
  fast: fast(definitions, kernel)(instance),
  value: instrumented(definitions, kernel, { instance: jsInstance, isAst: false, annotating: false, evaluated: false, instrumented: false })(instance),
  plugins: instrumented(definitions, kernel, { instance: jsInstance, isAst: false, annotating: false, evaluated: false, instrumented: true })(instance, [plugin]),
  ast: instrumented(definitions, kernel, { instance: astInstance, isAst: true, annotating: false, evaluated: false, instrumented: false })(fromJs(instance, "https://example.com/instance")),
  annotating: instrumented(definitions, kernel, { instance: astInstance, isAst: true, annotating: true, evaluated: false, instrumented: false })(fromJs(instance, "https://example.com/instance")),
  evaluated: instrumented(definitions, kernel, { instance: astInstance, isAst: true, annotating: true, evaluated: true, instrumented: false })(fromJs(instance, "https://example.com/instance"))
});
