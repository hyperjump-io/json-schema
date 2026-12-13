import { visit } from "unist-util-visit";
import { appliedInPlace, leadsBackTo, selfApplication } from "../../kernel/self-application.js";
import { appliedSchemas } from "../applied.js";
import { documentForLint } from "../document.js";
import { lintRule } from "../lint-rule.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 */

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
  /** @type Map<string, [string, JsonSchemaKeywordNode][]> */
  const appliedAlways = new Map();
  /** @type Map<string, [string, JsonSchemaKeywordNode][]> */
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
   * the keyword that applies it
   *
   * @type (location: string, sometimes: boolean) => [string, JsonSchemaKeywordNode][]
   */
  const appliedBySchema = (location, sometimes) => {
    const known = (sometimes ? appliedSometimes : appliedAlways).get(location);
    if (known !== undefined) {
      return known;
    }

    const node = nodes.get(location);
    /** @type [string, JsonSchemaKeywordNode][] */
    const result = [];
    for (const keyword of (node && keywordsOf(node)) ?? []) {
      const applied = appliedBy(keyword);
      for (const handle of appliedInPlace(keyword.group.expression, sometimes)) {
        const schemaNode = schemaOf(applied(handle));
        if (schemaNode !== undefined) {
          nodes.set(schemaNode.location, schemaNode);
          result.push([schemaNode.location, keyword.keywordNode]);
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
      file.message("This schema applies itself to the same value, so validating with it never ends", { place: node.position });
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

  // Each way around is reported once, where the first of its schemas in
  // the document applies the next
  /** @type Set<string> */
  const reported = new Set();
  for (const schemaNode of document.schemas.keys()) {
    const { location } = schemaNode;

    for (const sometimes of withSelfApplication) {
      const chain = leadsBackTo(location, (each) => appliedBySchema(each, sometimes).map(([applied]) => applied));
      if (chain === undefined) {
        continue;
      }

      const key = [...new Set(chain)].sort().join("\n");
      if (!reported.has(key)) {
        reported.add(key);
        const keywordNode = appliedBySchema(location, sometimes).find(([applied]) => applied === chain[1])?.[1];
        const reason = sometimes
          ? "This schema can apply itself to the same value, and validating never ends when it does"
          : "This schema applies itself to the same value, so validating with it never ends";
        file.message(reason, { place: (keywordNode ?? schemaNode).position });
      }
      break;
    }
  }
});

export default schemaAppliesItself;
