import { describe, test, expect } from "vitest";
import { appliedInPlace, kernelSelfApplication, leadsBackTo, selfApplication } from "./self-application.js";

/**
 * @import { Expression, KernelSchema } from "./kernel.d.ts"
 */

/** @type (schema: string) => Expression */
const apply = (schema) => ({ op: "apply", schema });

describe("appliedInPlace", () => {
  test.each(/** @type [string, Expression, string[], string[]][] */ ([
    ["apply", apply("a"), ["a"], ["a"]],
    ["all", { op: "all", of: [apply("a"), apply("b")] }, ["a", "b"], ["a", "b"]],
    ["one", { op: "one", of: [apply("a"), apply("b")] }, ["a", "b"], ["a", "b"]],
    ["not", { op: "not", of: apply("a") }, ["a"], ["a"]],
    ["any, whose first is always evaluated", { op: "any", of: [apply("a"), apply("b")] }, ["a"], ["a", "b"]],
    ["cases, whose first condition is always evaluated", { op: "cases", cases: [[apply("a"), apply("b")], [apply("c"), null]], otherwise: apply("d") }, ["a"], ["a", "b", "c", "d"]],
    ["a switch", { op: "typeSwitch", cases: { object: apply("a") }, otherwise: apply("b") }, [], ["a", "b"]],
    ["a property", { op: "property", name: "p", of: apply("a") }, [], []],
    ["every property, item, and name", { op: "all", of: [{ op: "eachProperty", select: { pattern: "" }, of: apply("a") }, { op: "eachItem", from: 0, of: apply("b") }, { op: "eachPropertyName", of: apply("c") }] }, [], []],
    ["contains", { op: "contains", of: apply("a"), min: 1, max: null }, [], []],
    ["a dynamic reference", { op: "dynamicApply", anchor: "a", fallback: "a" }, [], []]
  ]))("%s", (_name, expression, always, sometimes) => {
    expect(appliedInPlace(expression, false)).to.eql(always);
    expect(appliedInPlace(expression, true)).to.eql(sometimes);
  });
});

describe("selfApplication", () => {
  /** @type (graph: Record<string, string[]>) => string[] | undefined */
  const chainIn = (graph) => selfApplication(Object.keys(graph), (handle) => graph[handle] ?? []);

  test("a schema that applies itself", () => {
    expect(chainIn({ a: ["a"] })).to.eql(["a", "a"]);
  });

  test("schemas that apply each other", () => {
    expect(chainIn({ root: ["a"], a: ["b"], b: ["c"], c: ["a"] })).to.eql(["a", "b", "c", "a"]);
  });

  test("schemas that don't lead back", () => {
    expect(chainIn({ root: ["a", "b"], a: ["c"], b: ["c"], c: [] })).to.equal(undefined);
  });

  test("a schema that isn't known applies nothing", () => {
    expect(chainIn({ a: ["elsewhere"] })).to.equal(undefined);
  });

  test("a long chain doesn't overflow the stack", () => {
    /** @type Record<string, string[]> */
    const graph = {};
    for (let index = 0; index < 100000; index++) {
      graph[`s${index}`] = [`s${index + 1}`];
    }

    expect(chainIn(graph)).to.equal(undefined);
    graph.s100000 = ["s99999"];
    expect(chainIn(graph)).to.eql(["s99999", "s100000", "s99999"]);
  });
});

describe("leadsBackTo", () => {
  /** @type Record<string, string[]> */
  const graph = { root: ["a", "root"], a: ["b"], b: ["a"], other: ["a"] };
  /** @type (handle: string) => string[] */
  const applied = (handle) => graph[handle] ?? [];

  test("a schema's own way back, though something it applies goes around without it", () => {
    expect(leadsBackTo("root", applied)).to.eql(["root", "root"]);
  });

  test("each schema of a way around", () => {
    expect(leadsBackTo("a", applied)).to.eql(["a", "b", "a"]);
    expect(leadsBackTo("b", applied)).to.eql(["b", "a", "b"]);
  });

  test("a schema that only leads to one", () => {
    expect(leadsBackTo("other", applied)).to.equal(undefined);
  });
});

describe("kernelSelfApplication", () => {
  /** @type (expressions: Expression[]) => KernelSchema */
  const schema = (expressions) => ({
    resource: "https://example.com/schema",
    keywords: expressions.map((expression, index) => ({ keywordUri: `https://example.com/keyword/${index}`, location: `#/${index}`, sources: [], expression }))
  });

  test("only what's always applied counts", () => {
    expect(kernelSelfApplication({ a: schema([apply("a")]) })).to.eql(["a", "a"]);
    expect(kernelSelfApplication({ a: schema([{ op: "any", of: [{ op: "typeIs", types: ["string"] }, apply("a")] }]) })).to.equal(undefined);
    expect(kernelSelfApplication({ a: schema([{ op: "property", name: "child", of: apply("a") }]), b: true })).to.equal(undefined);
  });
});
