import { evaluatorForLint } from "../evaluate.js";
import { documentForLint } from "../document.js";
import { lintRule } from "../lint-rule.js";
import { list } from "../list.js";
import { schemaGroup } from "../schema-group.js";
import { findKeyword } from "../utilities.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode, JsonSchemaTolerantNode } from "../../schema/schema-ast.d.ts"
 * @import { LintDocument } from "../document.d.ts"
 * @import { SchemaLink } from "../schema-group.d.ts"
 */

const defaultUri = "https://json-schema.org/keyword/default";
const examplesUri = "https://json-schema.org/keyword/examples";

/**
 * A `default` or `examples` keyword, with its values. `schemaNode` is the
 * schema it's in.
 *
 * @typedef {{ schemaNode: JsonSchemaNode; keywordNode: JsonSchemaKeywordNode; isDefault: boolean; valueNodes: JsonSchemaTolerantNode[] }} Values
 */

/** @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void> */
const invalidDefaultOrExample = lintRule({ origin: "json-schema-lint:invalid-default-or-example", url: "https://hyperjump.io/json-schema/linting/rules/invalid-default-or-example/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    // The schema wasn't resolved, so it can't be evaluated
    return;
  }

  // A value is reported only if it fails. One that might, like one a
  // reference that can't be followed decides, isn't.
  const evaluator = evaluatorForLint(document);
  /** @type (schemaNode: JsonSchemaNode, valueNode: JsonSchemaTolerantNode) => JsonSchemaKeywordNode[] */
  const rejecting = (schemaNode, valueNode) => evaluator.keywords(schemaNode, valueNode)
    .filter(([, { valid }]) => valid === false)
    .map(([{ keywordNode }]) => keywordNode);

  for (const schemaNode of document.schemas.keys()) {
    for (const uri of [defaultUri, examplesUri]) {
      const own = valuesIn(schemaNode, uri);
      if (own !== undefined) {
        for (const valueNode of own.valueNodes) {
          const keywordNodes = rejecting(schemaNode, valueNode);
          if (keywordNodes.length > 0) {
            const what = own.isDefault ? `the '${own.keywordNode.children[0].value}' value` : "this example";
            file.message(`${rejects(keywordNodes)} ${what}`, { ancestors: [valueNode] });
          }
        }
        continue;
      }

      // Without its own, a schema gets the ones of the schemas it applies.
      // One that's invalid in a schema on the way to this one is reported
      // there.
      for (const { values, through, link } of appliedValues(document, schemaNode, uri)) {
        const invalid = values.valueNodes
          .map((valueNode) => ({ valueNode, keywordNodes: rejecting(schemaNode, valueNode) }))
          .filter(({ valueNode, keywordNodes }) => keywordNodes.length > 0
            && through.every((node) => rejecting(node, valueNode).length === 0));
        if (invalid.length > 0) {
          const all = new Set(invalid.flatMap(({ keywordNodes }) => keywordNodes));
          const keywordNodes = [...all].sort((a, b) => /** @type number */ (a.position?.start.offset) - /** @type number */ (b.position?.start.offset));
          const examples = invalid.length === 1 ? "an example" : `${invalid.length} examples`;
          const what = values.isDefault ? `the '${values.keywordNode.children[0].value}' value` : examples;
          file.message(`${rejects(keywordNodes)} ${what} from '${linkName(link)}'`, { ancestors: [keywordNodes[0]] });
        }
      }
    }
  }
});

export default invalidDefaultOrExample;

/** @type (keywordNodes: JsonSchemaKeywordNode[]) => string */
const rejects = (keywordNodes) => {
  const names = keywordNodes.map((keywordNode) => `'${keywordNode.children[0].value}'`);
  return `${list(names)} ${names.length === 1 ? "rejects" : "reject"}`;
};

/** @type (schemaNode: JsonSchemaNode, uri: string) => Values | undefined */
const valuesIn = (schemaNode, uri) => {
  const keywordNode = findKeyword(schemaNode, uri);
  if (keywordNode === undefined) {
    return;
  }

  const valueNode = keywordNode.children[1];
  const isDefault = uri === defaultUri;
  const items = valueNode.jsonType === "array" ? valueNode.children : [];
  return { schemaNode, keywordNode, isDefault, valueNodes: isDefault ? [valueNode] : items };
};

/**
 * The closest `default` or `examples` on each path from a schema through the
 * schemas it applies in place, like `$ref` and `allOf`, in this document or
 * another. `through` is the schemas on the path, from the one the keyword is
 * in, and `link` is the path's first link. Paths through `not` or `if` aren't
 * followed, because a value there isn't meant to be valid against the schema
 * around it.
 *
 * @type (document: LintDocument, schemaNode: JsonSchemaNode, uri: string) => { values: Values; through: JsonSchemaNode[]; link: SchemaLink }[]
 */
const appliedValues = (document, schemaNode, uri) => {
  const { links } = schemaGroup(document, schemaNode);
  const seen = new Set([schemaNode]);

  /** @type (node: JsonSchemaNode, through: JsonSchemaNode[], first?: SchemaLink) => { values: Values; through: JsonSchemaNode[]; link: SchemaLink }[] */
  const follow = (node, through, first) => links.flatMap((link) => {
    if (link.from !== node || link.negated || link.condition || seen.has(link.to)) {
      return [];
    }

    seen.add(link.to);
    const path = [link.to, ...through];
    const values = valuesIn(link.to, uri);
    return values === undefined ? follow(link.to, path, first ?? link) : [{ values, through: path, link: first ?? link }];
  });

  return follow(schemaNode, []);
};

/**
 * What a message calls a link: the reference keyword, or where the schema is
 * in the one that applies it, like `anyOf/0`
 *
 * @type (link: SchemaLink) => string
 */
const linkName = ({ from, to, keywordUri, reference }) => reference
  ? findKeyword(from, keywordUri)?.children[0].value ?? "$ref"
  : to.location.slice(from.location.length + 1);
