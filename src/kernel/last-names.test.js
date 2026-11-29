import { describe, test, expect } from "vitest";
import { fromJs, jsonValue } from "@hyperjump/browser";
import { withLastNames } from "./last-names.js";

/**
 * @import { Json } from "@hyperjump/browser"
 * @import { InstanceNode } from "./instance.js"
 */

const url = "https://example.com/instance";

/**
 * A property's node, to add to an object's
 *
 * @type (name: string, value: Json) => any
 */
const property = (name, value) => /** @type any */ (fromJs({ [name]: value }, url)).children[0];

/**
 * An object's node with properties added that have names it has already,
 * marked the way browser's parser marks one
 *
 * @type (value: Record<string, Json>, more: [string, Json][]) => any
 */
const withDuplicates = (value, more) => {
  const node = /** @type any */ (fromJs(value, url));
  node.children.push(...more.map(([name, value]) => property(name, value)));
  node.duplicateNames = true;
  return node;
};

describe("withLastNames", () => {
  test("an instance that isn't marked is returned as it is", () => {
    const node = /** @type InstanceNode */ (fromJs({ a: 1, b: [{ a: 2 }] }, url));
    expect(withLastNames(node, false)).to.equal(node);
  });

  test("the last property with a name is the one that's kept", () => {
    const node = withDuplicates({ a: 1, b: 2 }, [["a", 3]]);
    const result = /** @type any */ (withLastNames(node, false));

    expect(jsonValue(result)).to.eql({ b: 2, a: 3 });
    expect(result.children.map((/** @type any */ child) => child.children[0].value)).to.eql(["b", "a"]);
    expect(result.children[1]).to.equal(node.children[2]);
  });

  test("the caller's tree isn't changed", () => {
    const node = withDuplicates({ a: 1 }, [["a", 2]]);
    withLastNames(node, false);

    expect(node.children).to.have.length(2);
    expect("data" in node).to.equal(false);
  });

  test("only the marked nodes are copied", () => {
    const inner = withDuplicates({ c: 1 }, [["c", 2]]);
    const root = /** @type any */ (fromJs({ a: { x: 1 }, b: [null] }, url));
    root.duplicateNames = true;
    const array = root.children[1].children[1];
    array.children[0] = inner;
    array.duplicateNames = true;

    const result = /** @type any */ (withLastNames(root, false));

    expect(result).not.to.equal(root);
    expect(result.children[0]).to.equal(root.children[0]);
    expect(result.children[1]).not.to.equal(root.children[1]);
    expect(jsonValue(result)).to.eql({ a: { x: 1 }, b: [{ c: 2 }] });
  });

  test("a copy shares its node's data when annotating, so an annotation is on both", () => {
    const node = withDuplicates({ a: 1 }, [["a", 2]]);
    const result = /** @type any */ (withLastNames(node, true));
    result.data.annotations = "on the copy";

    expect(node.data.annotations).to.equal("on the copy");
  });
});
