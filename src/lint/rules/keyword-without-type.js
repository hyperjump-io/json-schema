import { visit } from "unist-util-visit";
import { subexpressions } from "../../kernel/kernel.js";
import { canPass, formatOfKeyword, hasInvalidKeyword, keywordAppliesTo, operationsOf } from "../analysis.js";
import { appliedSchemas } from "../applied.js";
import { documentForLint } from "../document.js";
import { lintRule } from "../lint-rule.js";
import { list } from "../list.js";
import { isAppliedToAValue, schemaGroup } from "../schema-group.js";
import { findKeyword } from "../utilities.js";

/**
 * @import { Node } from "unist"
 * @import { JsonType } from "@hyperjump/browser"
 * @import { Expression } from "../../kernel/kernel.d.ts"
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 * @import { SchemaLink } from "../schema-group.d.ts"
 */

/** @type Record<string, string> */
const plurals = {
  null: "null",
  boolean: "booleans",
  number: "numbers",
  string: "strings",
  array: "arrays",
  object: "objects"
};

/** @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void> */
const keywordWithoutType = lintRule({ origin: "json-schema-lint:keyword-without-type", url: "https://hyperjump.io/json-schema/linting/rules/keyword-without-type/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  /** @type JsonSchemaNode[] */
  const schemas = [];
  visit(tree, "json-schema", (node) => {
    const schemaNode = /** @type JsonSchemaNode */ (node);
    schemas.push(schemaNode);
  });

  // Property names are always strings, so there are no other types to allow
  /** @type Set<JsonSchemaNode> */
  const propertyNamesSchemas = new Set();
  for (const keywords of document.schemas.values()) {
    for (const { group, keywordNode } of keywords) {
      if (operationsOf(group.expression).some((operation) => operation.op === "eachPropertyName" && operation.of.op === "apply")) {
        propertyNamesSchemas.add(/** @type JsonSchemaNode */ (keywordNode.children[1]));
      }
    }
  }

  const everyType = Object.keys(plurals).length;
  const { keywordsOf, find, appliedBy } = appliedSchemas(document);

  // The types a schema can pass, from its keywords and the schemas they
  // apply in place, in whichever document they're in. A schema that's a
  // reference (draft-04 through draft-07) is what it refers to. One that
  // applies itself, or isn't known, can pass any type.
  /** @type Map<JsonSchemaNode, Set<JsonType> | undefined> */
  const passable = new Map();
  /** @type (schemaNode: JsonSchemaNode | undefined) => Set<JsonType> | undefined */
  const typesOf = (schemaNode) => {
    if (schemaNode === undefined || passable.has(schemaNode)) {
      return schemaNode && passable.get(schemaNode);
    }

    passable.set(schemaNode, undefined);
    /** @type Set<JsonType> | undefined */
    let types;
    if (schemaNode.type === "jref-reference") {
      types = typesOf(find(schemaNode.href));
    } else if (schemaNode.jsonType === "boolean") {
      types = schemaNode.value ? undefined : new Set();
    } else {
      const expressions = (keywordsOf(schemaNode) ?? []).map((keyword) => {
        const applied = appliedBy(keyword);
        return canPass(keyword.group.expression, (handle) => typesOf(applied(handle)));
      });
      types = canPassAll(expressions);
    }
    passable.set(schemaNode, types);
    return types;
  };

  // Whether a schema only applies another where a condition that says the
  // type passes, like `then` with an `if` that has a `type`, or a dependent
  // schema, which only applies to objects. A schema that's a reference is
  // applied by the URI it refers to.
  /** @type (from: JsonSchemaNode, to: JsonSchemaNode) => boolean */
  const appliesWhereTyped = (from, to) => {
    return (keywordsOf(from) ?? []).some((keyword) => {
      const applied = appliedBy(keyword);
      /** @type (handle: string) => boolean */
      const isApplied = (handle) => to.type === "jref-reference" ? handle === to.href : applied(handle) === to;

      /** @type (expression: Expression) => boolean */
      const isBranchWhereTyped = (expression) => {
        if (expression.op !== "cases") {
          return subexpressions(expression).some(isBranchWhereTyped);
        }
        return expression.cases.some(([condition, then]) => {
          return then !== null && operationsOf(then).some((operation) => operation.op === "apply" && isApplied(operation.schema))
            && canPass(condition, (handle) => typesOf(applied(handle))).size < everyType;
        });
      };
      return isBranchWhereTyped(keyword.group.expression);
    });
  };

  // Where a schema is applied to a value that nothing says the type of, going
  // up through what applies it in place: the last reference on the way there,
  // or undefined if there isn't one. `someTyped` is whether something says it
  // in another place it's applied. A sibling in an `anyOf` doesn't say the
  // type, because it doesn't have to pass. A `not` rejects the type a keyword
  // in it is for, so other types are already invalid.
  /** @type (schemaNode: JsonSchemaNode, links: SchemaLink[]) => { uses: Set<SchemaLink | undefined>; someTyped: boolean } */
  const untypedUses = (schemaNode, links) => {
    /** @type Set<SchemaLink | undefined> */
    const uses = new Set();
    /** @type Map<SchemaLink | undefined, Set<JsonSchemaNode>> */
    const seen = new Map();
    let someTyped = false;

    /** @type (node: JsonSchemaNode, reference: SchemaLink | undefined, negated: boolean) => void */
    const follow = (node, reference, negated) => {
      const seenNodes = seen.get(reference) ?? new Set();
      seen.set(reference, seenNodes);
      if (seenNodes.has(node)) {
        return;
      }
      seenNodes.add(node);

      const types = typesOf(node);
      if ((types !== undefined && types.size < everyType) || propertyNamesSchemas.has(node)) {
        someTyped = true;
        return;
      }

      if (!negated && isAppliedToAValue(document, node)) {
        uses.add(reference);
      }
      for (const link of links.filter(({ to }) => to === node)) {
        if (appliesWhereTyped(link.from, node)) {
          someTyped = true;
        } else {
          follow(link.from, link.reference ? link : reference, negated !== link.negated);
        }
      }
    };
    follow(schemaNode, undefined, false);

    return { uses, someTyped };
  };

  /** @type (keywordNode: Node, labels: string[], typeList: string) => void */
  const report = (keywordNode, labels, typeList) => {
    const names = list(labels);
    const verb = labels.length === 1 ? "applies" : "apply";
    file.message(`${names[0].toUpperCase()}${names.slice(1)} ${verb} only to ${typeList}, but there's no 'type', so values of other types are valid`, { ancestors: [keywordNode] });
  };

  // What each reference finds that needs a type, by the types it's for
  /** @type Map<SchemaLink, Map<string, Set<string>>> */
  const byReference = new Map();

  for (const group of new Set(schemas.map((schemaNode) => schemaGroup(document, schemaNode)))) {
    // What can't be followed might say the type, and so might a keyword with
    // an invalid value
    if (group.unknown || group.schemas.some((schemaNode) => hasInvalidKeyword(document, schemaNode))) {
      continue;
    }

    for (const schemaNode of group.schemas) {
      if (schemaNode.jsonType !== "object") {
        continue;
      }

      // A format that could apply to any type isn't reported, and neither is
      // a keyword with no effect, which applies to nothing
      const keywords = keywordsOf(schemaNode) ?? [];
      const typedKeywords = /** @type JsonSchemaKeywordNode[] */ (schemaNode.children)
        .map((keywordNode) => ({ keywordNode, types: keywordAppliesTo(document, keywords, keywordNode) }))
        .filter(({ types }) => types.length > 0 && types.length < everyType);
      if (typedKeywords.length === 0) {
        continue;
      }

      // A definition that's used with a type somewhere is meant to be, so the
      // uses without one are reported. Otherwise, the definition is, unless
      // it's in another document.
      const { uses, someTyped } = untypedUses(schemaNode, group.links);
      const reportHere = uses.has(undefined) || (uses.size > 0 && !someTyped && document.schemas.has(schemaNode));
      for (const { keywordNode, types } of typedKeywords) {
        const format = formatOfKeyword(keywords, keywordNode);
        const label = format === undefined ? `'${keywordNode.children[0].value}'` : `the '${format}' format`;
        const typeList = types.map((type) => plurals[type]).join(" or ");
        if (reportHere) {
          report(keywordNode, [label], typeList);
          continue;
        }

        for (const reference of /** @type Set<SchemaLink> */ (uses)) {
          const byTypes = byReference.get(reference) ?? new Map();
          byReference.set(reference, byTypes);
          byTypes.set(typeList, (byTypes.get(typeList) ?? new Set()).add(label));
        }
      }
    }
  }

  for (const [{ from, keywordUri }, byTypes] of byReference) {
    // A schema that's a reference (draft-04 through draft-07) has no keywords
    const keywordNode = findKeyword(from, keywordUri);
    for (const [typeList, labels] of byTypes) {
      const names = [...labels];
      names[names.length - 1] += ` in '${keywordNode?.children[0].value ?? "$ref"}'`;
      report(keywordNode ?? from, names, typeList);
    }
  }
});

/**
 * The types every one of some expressions can pass, or undefined if that's
 * every type
 *
 * @type (types: Set<JsonType>[]) => Set<JsonType> | undefined
 */
const canPassAll = (types) => {
  return types.length === 0 ? undefined : types.reduce((result, each) => new Set([...result].filter((type) => each.has(type))));
};

export default keywordWithoutType;
