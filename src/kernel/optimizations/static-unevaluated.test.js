import { describe, test, expect } from "vitest";
import { jsonSchemaConfig } from "../../json-schema.js";
import { SchemaRegistry } from "../../registry/schema-registry.js";
import { v1Dialect, v1DialectUri } from "../../dialects/v1/index.js";
import { draft201909Dialect, draft201909DialectUri } from "../../dialects/draft-2019-09/index.js";
import staticUnevaluated from "./static-unevaluated.js";
import { compile as compileSchema, serialize } from "../../operations/compile.js";

/**
 * @import { Json } from "@hyperjump/browser"
 * @import { Expression, Kernel, KeywordGroup } from "../kernel.d.ts"
 * @import { JsonSchemaConfig } from "../../json-schema.d.ts"
 */

const jsonSchema = jsonSchemaConfig({ dialects: [v1Dialect] });

const draft201909JsonSchema = jsonSchemaConfig({ dialects: [draft201909Dialect] });

const mode = { fast: true, plugins: false, annotations: false, marks: false };

let count = 0;

describe("staticUnevaluated", () => {
  describe("unevaluatedProperties", () => {
    test("selects what its siblings' properties and patterns don't", async () => {
      const groups = await optimizedGroups({
        properties: { foo: true },
        patternProperties: { "^x-": true },
        allOf: [{ properties: { bar: true } }],
        $ref: "#/$defs/baz",
        $defs: { baz: { properties: { baz: true } } },
        unevaluatedProperties: false
      });
      expect(groups.at(-1)).to.eql(["unevaluatedProperties", { op: "eachProperty", select: { except: { names: ["foo", "bar", "baz"], patterns: ["^x-"] } } }]);
    });

    test("is pass if a sibling marks every property", async () => {
      const groups = await optimizedGroups({
        allOf: [{ additionalProperties: true }],
        unevaluatedProperties: false
      });
      expect(groups.at(-1)).to.eql(["unevaluatedProperties", "pass"]);
    });

    test("is pass if a sibling has unevaluatedProperties", async () => {
      const groups = await optimizedGroups({
        allOf: [{ unevaluatedProperties: true }],
        unevaluatedProperties: false
      });
      expect(groups.at(-1)).to.eql(["unevaluatedProperties", "pass"]);
    });

    test("ignores what applies to properties' values and names", async () => {
      const groups = await optimizedGroups({
        properties: { foo: { properties: { bar: true } } },
        propertyNames: { properties: { baz: true } },
        unevaluatedProperties: false
      });
      expect(groups.at(-1)).to.eql(["unevaluatedProperties", { op: "eachProperty", select: { except: { names: ["foo"], patterns: [] } } }]);
    });

    test("ignores not, whose marks are never kept", async () => {
      const groups = await optimizedGroups({
        not: { properties: { foo: true } },
        unevaluatedProperties: false
      });
      expect(groups.at(-1)).to.eql(["unevaluatedProperties", { op: "eachProperty", select: { except: { names: [], patterns: [] } } }]);
    });

    test("is replaced next to a condition whose schemas don't mark properties", async () => {
      const groups = await optimizedGroups({
        anyOf: [{ required: ["foo"] }, { type: "object" }],
        unevaluatedProperties: false
      });
      expect(groups.at(-1)).to.eql(["unevaluatedProperties", { op: "eachProperty", select: { except: { names: [], patterns: [] } } }]);
    });

    test("is kept next to a condition whose schemas mark properties", async () => {
      const groups = await optimizedGroups({
        anyOf: [{ properties: { foo: true } }, true],
        unevaluatedProperties: false
      });
      expect(groups.at(-1)).to.eql(["unevaluatedProperties", { op: "eachProperty", select: { unevaluated: true } }]);
    });

    test("is kept next to if, whose condition's marks are kept if it passes", async () => {
      const groups = await optimizedGroups({
        if: { properties: { foo: true } },
        unevaluatedProperties: false
      });
      expect(groups.at(-1)).to.eql(["unevaluatedProperties", { op: "eachProperty", select: { unevaluated: true } }]);
    });

    test("is kept next to a schema that applies itself to the same instance", async () => {
      const groups = await optimizedGroups({
        $defs: { loop: { anyOf: [{ type: "string" }, { $ref: "#/$defs/loop" }] } },
        $ref: "#/$defs/loop",
        unevaluatedProperties: false
      });
      expect(groups.at(-1)).to.eql(["unevaluatedProperties", { op: "eachProperty", select: { unevaluated: true } }]);
    });
  });

  describe("unevaluatedItems", () => {
    test("starts after its siblings' prefix", async () => {
      const groups = await optimizedGroups({
        prefixItems: [true],
        allOf: [{ prefixItems: [true, true] }],
        unevaluatedItems: false
      });
      expect(groups.at(-1)).to.eql(["unevaluatedItems", { op: "eachItem", from: 2 }]);
    });

    test("is pass if a sibling marks every item", async () => {
      const groups = await optimizedGroups({
        prefixItems: [true],
        items: true,
        unevaluatedItems: false
      });
      expect(groups.at(-1)).to.eql(["unevaluatedItems", "pass"]);
    });

    test("is kept next to contains, which marks items that depend on the instance", async () => {
      const groups = await optimizedGroups({
        contains: { type: "string" },
        unevaluatedItems: false
      });
      expect(groups.at(-1)).to.eql(["unevaluatedItems", { op: "eachItem", unevaluated: true }]);
    });

    test("is every item next to 2019-09's contains, which marks nothing", async () => {
      const groups = await optimizedGroups({
        contains: { type: "string" },
        unevaluatedItems: false
      }, { jsonSchema: draft201909JsonSchema, dialectUri: draft201909DialectUri });
      expect(groups.at(-1)).to.eql(["unevaluatedItems", { op: "eachItem", from: 0 }]);
    });

    test("starts after 2019-09's items array", async () => {
      const groups = await optimizedGroups({
        items: [true],
        unevaluatedItems: false
      }, { jsonSchema: draft201909JsonSchema, dialectUri: draft201909DialectUri });
      expect(groups.at(-1)).to.eql(["unevaluatedItems", { op: "eachItem", from: 1 }]);
    });

    test("is pass next to itemPattern, which marks every item if it passes", async () => {
      const groups = await optimizedGroups({
        itemPattern: [{ type: "string" }, "*"],
        unevaluatedItems: false
      });
      expect(groups.at(-1)).to.eql(["unevaluatedItems", "pass"]);
    });
  });

  test("doesn't change schemas without unevaluated selectors", async () => {
    const kernel = await compile({ properties: { foo: true } });
    expect(staticUnevaluated.optimize(kernel, mode).size).to.equal(0);
  });

  test("doesn't change anything for plugins, which see marks of schemas that fail", async () => {
    const kernel = await compile({ properties: { foo: true }, unevaluatedProperties: false });
    expect(staticUnevaluated.optimize(kernel, { fast: false, plugins: true, annotations: false, marks: false }).size).to.equal(0);
    expect(staticUnevaluated.optimize(kernel, { fast: false, plugins: true, annotations: true, marks: false }).size).to.equal(0);
  });

  test("changes schemas when annotating without plugins, which only keeps annotations of schemas that pass", async () => {
    const kernel = await compile({ properties: { foo: true }, unevaluatedProperties: false });
    expect(staticUnevaluated.optimize(kernel, { fast: false, plugins: false, annotations: true, marks: false }).size).to.equal(1);
  });

  // No built-in keyword lowers to these, but a custom one could
  describe("kernels of custom keywords", () => {
    test("of two groups that read marks, the first doesn't see what the second marks", () => {
      const groups = optimizedExpressions([
        { op: "eachProperty", select: { unevaluated: true }, of: { op: "fail" } },
        { op: "eachProperty", select: { unevaluated: true }, of: { op: "pass" } }
      ]);
      expect(groups).to.eql([
        { op: "eachProperty", select: { except: { names: [], patterns: [] } }, of: { op: "fail" } },
        { op: "pass" }
      ]);
    });

    test("of two groups that read items' marks, the first doesn't see what the second marks", () => {
      const groups = optimizedExpressions([
        { op: "eachItem", unevaluated: true, of: { op: "fail" } },
        { op: "eachItem", unevaluated: true, of: { op: "pass" } }
      ]);
      expect(groups).to.eql([{ op: "eachItem", from: 0, of: { op: "fail" } }, { op: "pass" }]);
    });

    test("what the groups of an inline mark is counted", () => {
      const groups = optimizedExpressions([
        { op: "inline", schema: "https://example.com/kernel#/inlined", keywords: [group({ op: "property", name: "a", of: { op: "pass" } }, 0)] },
        { op: "eachProperty", select: { unevaluated: true }, of: { op: "fail" } }
      ]);
      expect(groups[1]).to.eql({ op: "eachProperty", select: { except: { names: ["a"], patterns: [] } }, of: { op: "fail" } });
    });
  });
});

/** @type (schema: Record<string, Json>, dialect?: { jsonSchema: JsonSchemaConfig; dialectUri: string }) => Promise<Kernel> */
const compile = async (schema, dialect = { jsonSchema, dialectUri: v1DialectUri }) => {
  const uri = `https://example.com/schema-${count++}`;
  const registry = new SchemaRegistry([{ schema, retrievalUri: uri, dialectUri: dialect.dialectUri }]);
  const compiled = await compileSchema(dialect.jsonSchema, uri, { registry });
  return /** @type Kernel */ (JSON.parse(serialize(compiled)));
};

/**
 * The root schema's keyword groups after the pass, by the last segment of
 * their keyword URIs, with what the groups that read marks became. What
 * they apply is left out, because it doesn't change.
 *
 * @type (schema: Record<string, Json>, dialect?: { jsonSchema: JsonSchemaConfig; dialectUri: string }) => Promise<[string, Json][]>
 */
const optimizedGroups = async (schema, dialect) => {
  const kernel = await compile(schema, dialect);
  const root = staticUnevaluated.optimize(kernel, mode).get(kernel.uri) ?? kernel.schemas[kernel.uri];
  if (typeof root === "boolean") {
    throw Error("Expected an object schema");
  }

  return root.keywords.map(({ keywordUri, expression }) => {
    const name = keywordUri.replace(/.*\/keyword\//, "");
    return [name, withoutOf(expression)];
  });
};

/** @type (expression: Expression) => Json */
const withoutOf = (expression) => {
  if (expression.op === "eachProperty" || expression.op === "eachItem") {
    return Object.fromEntries(Object.entries(expression).filter(([key]) => key !== "of"));
  }
  return expression.op;
};

/** @type (expression: Expression, index: number) => KeywordGroup */
const group = (expression, index) => ({ keywordUri: `https://example.com/keyword/${index}`, location: `https://example.com/kernel#/${index}`, sources: [], expression });

/**
 * The expressions of a schema's groups after the pass, for a kernel of one
 * schema with a group for each expression
 *
 * @type (expressions: Expression[]) => Expression[]
 */
const optimizedExpressions = (expressions) => {
  const uri = "https://example.com/kernel";
  /** @type Kernel */
  const kernel = {
    kernel: 1,
    uri: `${uri}#`,
    schemas: { [`${uri}#`]: { resource: uri, keywords: expressions.map(group) } },
    resources: { [uri]: { dynamicAnchors: {} } },
    reads: { evaluated: [`${uri}#`], dynamicScope: [] }
  };
  const root = staticUnevaluated.optimize(kernel, mode).get(kernel.uri) ?? kernel.schemas[kernel.uri];
  if (typeof root === "boolean") {
    throw Error("Expected an object schema");
  }
  return root.keywords.map(({ expression }) => expression);
};
