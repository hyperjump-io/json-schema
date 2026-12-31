import { visit } from "unist-util-visit";
import { appliedInPlace, leadsBackTo, selfApplication } from "../../kernel/self-application.js";
import { appliedSchemas, schemasIn } from "../applied.js";
import { documentForLint } from "../document.js";
import { lintRule } from "../lint-rule.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
 */

/**
 * What applies a schema by reference: the keyword, or in draft-04 through
 * draft-07, the schema that's a reference
 *
 * @typedef {JsonSchemaKeywordNode | JsonSchemaNode} ReferringNode
 */

const alwaysReason = "This reference makes a schema apply itself to the same value, so validating never ends";
const sometimesReason = "This reference can make a schema apply itself to the same value, and validating never ends when it does";

/**
 * The reference a keyword applies a schema by, or undefined for a subschema
 *
 * @type (keyword: LoweredKeyword, handle: string) => ReferringNode | undefined
 */
const referenceTo = ({ keywordNode, sourceNodes }, handle) => {
  /** @type {(node: JsonSchemaKeywordNode) => any} */
  const valueOf = (node) => node.children[1];
  const subschemas = [keywordNode, ...sourceNodes].flatMap((node) => schemasIn(valueOf(node)));
  if (subschemas.length === 0) {
    return keywordNode;
  }
  return subschemas.find((node) => node.type === "jref-reference" && (node.href === handle || node.location === handle));
};

/**
 * A schema applies another to the same value if a keyword of its lowers to
 * an `apply` that isn't on a property, an item, or a name
 * (`appliedInPlace`), so no keyword is named. A reference is followed to
 * what it found, into another document too. In draft-04 through draft-07,
 * a schema that's a reference is the schema it finds, so references that
 * lead back to one of them are a schema that applies itself.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const schemaAppliesItself = lintRule({ origin: "json-schema-lint:schema-applies-itself", url: "https://hyperjump.io/json-schema/linting/rules/schema-applies-itself/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  const { keywordsOf, find, appliedBy } = appliedSchemas(document);

  /** @type Map<string, JsonSchemaNode> */
  const nodes = new Map();
  /** @type Map<string, [string, ReferringNode | undefined][]> */
  const appliedAlways = new Map();
  /** @type Map<string, [string, ReferringNode | undefined][]> */
  const appliedSometimes = new Map();

  /**
   * The schema a keyword applies by a handle, which for a schema that's a
   * reference (draft-04 through draft-07) is the one it finds
   *
   * @type (node: JsonSchemaNode | undefined) => JsonSchemaNode | undefined
   */
  const schemaOf = (node) => {
    /** @type Set<JsonSchemaNode> */
    const followed = new Set();
    while (node?.type === "jref-reference" && !followed.has(node)) {
      followed.add(node);
      node = find(node.href);
    }
    return node?.type === "jref-reference" ? undefined : node;
  };

  /**
   * The schemas a schema applies to the same value, by location, each with
   * the reference it's applied by, unless it's a subschema
   *
   * @type (location: string, sometimes: boolean) => [string, ReferringNode | undefined][]
   */
  const appliedBySchema = (location, sometimes) => {
    const known = (sometimes ? appliedSometimes : appliedAlways).get(location);
    if (known !== undefined) {
      return known;
    }

    const node = nodes.get(location);
    /** @type [string, ReferringNode | undefined][] */
    const result = [];
    for (const keyword of (node && keywordsOf(node)) ?? []) {
      const applied = appliedBy(keyword);
      for (const handle of appliedInPlace(keyword.group.expression, sometimes)) {
        const schemaNode = schemaOf(applied(handle));
        if (schemaNode !== undefined) {
          nodes.set(schemaNode.location, schemaNode);
          result.push([schemaNode.location, referenceTo(keyword, handle)]);
        }
      }
    }
    (sometimes ? appliedSometimes : appliedAlways).set(location, result);
    return result;
  };

  for (const schemaNode of document.schemas.keys()) {
    nodes.set(schemaNode.location, schemaNode);
  }

  // Each way around is reported once, at its first reference in the
  // document. A reference that only leads to one isn't reported, and one
  // that's only in other documents is reported when they're linted.
  /** @type Set<JsonSchemaNode> */
  const reportedReferences = new Set();
  visit(tree, "jref-reference", (referenceNode) => {
    const node = /** @type JsonSchemaNode */ (/** @type unknown */ (referenceNode));
    if (node.type !== "jref-reference" || node.toSchema === false) {
      return;
    }

    /** @type JsonSchemaNode[] */
    const chain = [];
    /** @type JsonSchemaNode | undefined */
    let each = node;
    while (each?.type === "jref-reference" && !chain.includes(each)) {
      chain.push(each);
      each = find(each.href);
    }
    if (each === undefined || !chain.includes(each)) {
      return;
    }

    const wayAround = chain.slice(chain.indexOf(each));
    if (wayAround.includes(node) && !wayAround.some((reference) => reportedReferences.has(reference))) {
      for (const reference of wayAround) {
        reportedReferences.add(reference);
      }
      file.message(alwaysReason, { ancestors: [node] });
    }
  });

  // Nearly every document has none, which is found by following each
  // schema once. Only then is each schema asked for its own way back.
  const withSelfApplication = [false, true].filter((sometimes) => {
    return selfApplication(nodes.keys(), (each) => appliedBySchema(each, sometimes).map(([applied]) => applied)) !== undefined;
  });
  if (withSelfApplication.length === 0) {
    return;
  }

  // Subschemas only go deeper, so every way around has a reference, and one
  // that has a schema in this document leaves it by a reference in it. The
  // first of those in the document is where it's reported, once.
  const locations = [...document.schemas.keys()].map(({ location }) => location);
  /** @type Map<string, number> */
  const order = new Map(locations.map((location, index) => [location, index]));
  /** @type Set<string> */
  const appliesItself = new Set();
  /** @type Set<ReferringNode> */
  const reported = new Set();
  for (const sometimes of withSelfApplication) {
    for (const location of locations) {
      const chain = appliesItself.has(location)
        ? undefined
        : leadsBackTo(location, (each) => appliedBySchema(each, sometimes).map(([applied]) => applied));
      if (chain === undefined) {
        continue;
      }
      appliesItself.add(location);

      const [first] = chain.slice(0, -1)
        .map((from, index) => ({ from, reference: appliedBySchema(from, sometimes).find(([applied, reference]) => applied === chain[index + 1] && reference)?.[1] }))
        .filter(({ from, reference }) => order.has(from) && reference !== undefined)
        .sort((a, b) => /** @type number */ (order.get(a.from)) - /** @type number */ (order.get(b.from)));
      const reference = /** @type ReferringNode */ (first.reference);
      if (!reported.has(reference)) {
        reported.add(reference);
        file.message(sometimes ? sometimesReason : alwaysReason, { ancestors: [reference] });
      }
    }
  }
});

export default schemaAppliesItself;
