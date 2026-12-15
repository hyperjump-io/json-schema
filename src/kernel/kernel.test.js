import { describe, test, expect } from "vitest";
import { explainsFailure, mapSubexpressions, subexpressions } from "./kernel.js";

/**
 * @import { Expression } from "./kernel.d.ts"
 */

/** @type Expression */
const a = { op: "equals", value: "a" };
/** @type Expression */
const b = { op: "equals", value: "b" };
/** @type Expression */
const c = { op: "equals", value: "c" };

/** @type Expression[] */
const expressions = [
  { op: "all", of: [a, b] },
  { op: "any", of: [a, b] },
  { op: "one", of: [a, b] },
  { op: "not", of: a },
  { op: "item", index: 0, of: a },
  { op: "eachItem", from: 1, of: a },
  { op: "contains", of: a, min: 1, max: null },
  { op: "property", name: "foo", of: a },
  { op: "eachProperty", select: { pattern: "^x" }, of: a },
  { op: "eachPropertyName", of: a },
  { op: "cases", cases: [[a, b], [c, null]], otherwise: a },
  { op: "cases", cases: [[a, null]], otherwise: null },
  { op: "typeSwitch", cases: { string: a, object: b }, otherwise: c },
  { op: "propertySwitch", name: "type", cases: [["x", a]], other: b, absent: c, unparsed: a },
  { op: "keySwitch", cases: [["x", a], ["y", b]], none: c, unparsed: a },
  { op: "itemSequence", pattern: { sequence: [{ item: a }, { repeat: { either: [{ item: b }, { item: c }] }, min: 0, max: null }] } },
  { op: "opaque", keyword: "https://example.com/keyword", value: null, schemas: [a, b] }
];

/** @type (expression: Expression) => Expression */
const wrap = (expression) => ({ op: "not", of: expression });

describe("mapSubexpressions", () => {
  test.each(expressions.map((expression) => [expression.op, expression]))("maps every subexpression of %s", (_op, expression) => {
    const mapped = mapSubexpressions(expression, wrap);
    expect(mapped.op).to.equal(expression.op);
    expect(subexpressions(mapped)).to.eql(subexpressions(expression).map(wrap));
  });

  test.each(expressions.map((expression) => [expression.op, expression]))("returns %s unchanged when nothing changes", (_op, expression) => {
    expect(mapSubexpressions(expression, (subexpression) => subexpression)).to.equal(expression);
  });

  test("keeps the parts that didn't change", () => {
    /** @type Expression */
    const expression = { op: "cases", cases: [[a, b], [c, null]], otherwise: null };
    const mapped = /** @type Extract<Expression, { op: "cases" }> */ (mapSubexpressions(expression, (subexpression) => subexpression === c ? wrap(c) : subexpression));
    expect(mapped.cases[0]).to.equal(expression.cases[0]);
    expect(mapped.cases[1]).to.eql([wrap(c), null]);
  });

  test("leaves operations without subexpressions as they are", () => {
    expect(mapSubexpressions(a, wrap)).to.equal(a);
    expect(mapSubexpressions({ op: "apply", schema: "#" }, wrap)).to.eql({ op: "apply", schema: "#" });
  });
});

describe("explainsFailure", () => {
  /** @type Expression */
  const applied = { op: "apply", schema: "https://example.com/schema#" };

  test.each(/** @type [string, Expression, boolean | undefined][] */ ([
    ["a schema applied to a property", { op: "property", name: "a", of: applied }, true],
    ["schemas applied to every property", { op: "eachProperty", select: { pattern: "^a" }, of: { op: "all", of: [applied, applied] } }, true],
    ["a schema applied to an item", { op: "item", index: 0, of: applied }, true],
    ["a schema applied to every item", { op: "eachItem", from: 0, of: applied }, true],
    ["a schema applied to every property name", { op: "eachPropertyName", of: applied }, true],
    ["a property that always passes", { op: "property", name: "a", of: { op: "pass" } }, true],
    // Nothing reports for these, so the operation has to
    ["an operation on a property", { op: "property", name: "a", of: { op: "typeIs", types: ["string"] } }, false],
    ["an operation on every property", { op: "eachProperty", select: { pattern: "^a" }, of: { op: "fail" } }, false],
    ["an operation on an item", { op: "item", index: 0, of: a }, false],
    ["an operation on every item", { op: "eachItem", from: 0, of: { op: "typeIs", types: ["number"] } }, false],
    ["an operation on every property name", { op: "eachPropertyName", of: { op: "stringLength", max: 2 } }, false],
    ["a schema and an operation on a property", { op: "property", name: "a", of: { op: "all", of: [applied, a] } }, false],
    // Which branch is evaluated decides
    ["a switch whose branches are schemas", { op: "typeSwitch", cases: { string: applied }, otherwise: applied }, true],
    ["a switch whose branches all fail", { op: "propertySwitch", name: "a", cases: [["x", { op: "fail" }]], other: { op: "fail" }, absent: { op: "fail" }, unparsed: { op: "fail" } }, false],
    ["a switch with a schema and a fail", { op: "typeSwitch", cases: { string: applied }, otherwise: { op: "fail" } }, undefined],
    ["cases with a schema and an operation", { op: "cases", cases: [[a, applied]], otherwise: a }, undefined],
    ["cases with a branch that passes", { op: "cases", cases: [[a, null]], otherwise: applied }, true],
    ["a switch and a schema", { op: "all", of: [{ op: "keySwitch", cases: [["a", applied]], none: { op: "fail" }, unparsed: applied }, applied] }, undefined],
    ["a switch and an operation", { op: "all", of: [{ op: "keySwitch", cases: [["a", applied]], none: { op: "fail" }, unparsed: applied }, a] }, false],
    ["a switch on a property", { op: "property", name: "a", of: { op: "typeSwitch", cases: { string: applied }, otherwise: { op: "fail" } } }, undefined]
  ]))("%s", (_name, expression, expected) => {
    expect(explainsFailure(expression)).to.equal(expected);
  });
});
