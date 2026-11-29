import { jsonPointerGet } from "@hyperjump/browser";
import { EXIT, visit } from "unist-util-visit";
import { comparable, excludes, implies, overlapping } from "../kernel/implies.js";
import { subexpressions } from "../kernel/kernel.js";
import { isWhollyLowered } from "./applied.js";
import { dynamicResources, resourceOf } from "./dynamic-scope.js";
import { marksAreRead, schemaGroup } from "./schema-group.js";

/**
 * @import { Node } from "unist"
 * @import { Expression } from "../kernel/kernel.d.ts"
 * @import { JsonSchemaKeywordNode, JsonSchemaNode } from "../schema/schema-ast.d.ts"
 * @import { LintDocument } from "./document.d.ts"
 */

/**
 * A schema in a keyword whose group is `all` or `any` of the schemas it
 * applies (`allOf`, `anyOf`) that the keyword says the same without,
 * because of another of its schemas (`implies`), with the keyword, where
 * the schema is, and the index of the other one. In `any`, it's a schema
 * that allows nothing another one doesn't. In `all`, it's a schema that
 * allows everything another one does. Of two that allow the same, it's
 * the later one, unless only the earlier one could be left out.
 *
 * A schema that might do more than pass or fail isn't one: it annotates,
 * or it marks properties or items where something might read the marks, or
 * what it does isn't known, or something could refer to it or to a schema
 * in it ({@link referableSchemas}). A schema that applies the keyword's
 * schema in place isn't why another is redundant, because what it allows
 * depends on the other one: in `anyOf: [{ "$ref": "#" }, { "type":
 * "string" }]`, a string passes the reference only because of the second
 * schema. `other` is undefined if the keyword's value
 * isn't an array of the schemas.
 *
 * @typedef {{ op: "all" | "any"; keywordNode: JsonSchemaKeywordNode; node: Node; other: number | undefined }} Redundant
 *
 * @type (document: LintDocument) => Redundant[]
 */
export const redundantSchemas = (document) => {
  const lowered = document.schemas;
  const relationsFrom = schemaRelations(document);
  const referable = referableSchemas(document);

  /** @type Redundant[] */
  const redundant = [];
  for (const [schemaNode, keywords] of lowered) {
    const { schemas, implies: expressionImplies, comparable: mightImply } = relationsFrom(schemaNode);
    /** @type boolean | undefined */
    let marksMightBeRead;

    for (const { group, keywordNode } of keywords) {
      const { expression } = group;
      if ((expression.op !== "all" && expression.op !== "any") || !expression.of.every(({ op }) => op === "apply")) {
        continue;
      }

      // Whether a schema of the keyword is why another has no effect
      /** @type (other: Expression, of: Expression) => boolean */
      const makesRedundant = expression.op === "all"
        ? (other, of) => expressionImplies(other, of)
        : (other, of) => expressionImplies(of, other);

      // Each schema is where it is in the keyword's value, if that's an array of them
      const valueNode = keywordNode.children[1];
      const itemNodes = valueNode.jsonType === "array" && valueNode.children.length === expression.of.length ? valueNode.children : undefined;
      // Whether a schema only passes or fails, as far as anything can see
      /** @type (boolean | undefined)[] */
      const onlyResults = [];
      /** @type (index: number) => boolean */
      const hasOnlyResult = (index) => {
        if (onlyResults[index] === undefined) {
          const effects = effectsOf(expression.of[index], schemas);
          if (effects.marks && marksMightBeRead === undefined) {
            const group = schemaGroup(document, schemaNode);
            marksMightBeRead = group.open || marksAreRead(document, group);
          }
          onlyResults[index] = !effects.unknown && !effects.annotates && !(effects.marks && marksMightBeRead)
            && !hasAny(itemNodes?.[index] ?? keywordNode, referable);
        }
        return onlyResults[index];
      };

      // Whether a schema applies the keyword's schema in place, so what
      // it allows depends on the keyword's other schemas
      /** @type (boolean | undefined)[] */
      const applyingItself = [];
      /** @type (index: number) => boolean */
      const appliesItself = (index) => {
        applyingItself[index] ??= appliesInPlace(expression.of[index], schemaNode.location, schemas);
        return applyingItself[index];
      };

      // Only schemas that might imply each other are compared
      const others = mightImply(expression.of);
      for (const [index, of] of expression.of.entries()) {
        // Of two that make each other redundant, the later one is, unless
        // only the earlier one has no other effect
        const other = others(index).find((otherIndex) => {
          const other = expression.of[otherIndex];
          return makesRedundant(other, of) && !appliesItself(otherIndex)
            && !(otherIndex > index && makesRedundant(of, other) && !appliesItself(index) && hasOnlyResult(otherIndex));
        });
        if (other !== undefined && hasOnlyResult(index)) {
          redundant.push({
            op: expression.op,
            keywordNode,
            node: itemNodes?.[index] ?? keywordNode,
            other: itemNodes === undefined ? undefined : other
          });
        }
      }
    }
  }
  return redundant;
};

/**
 * A schema in a keyword whose group is `one` of the schemas it applies
 * (`oneOf`) that allows nothing another of them doesn't (`implies`), so no
 * value passes the keyword because of it: whatever it allows, the other
 * one allows too. It's with the keyword, where the schema is, and the
 * index of the other one, which is undefined if the keyword's value isn't
 * an array of the schemas. Of two that allow the same, both are. A schema
 * that's known to allow nothing (`excludes`) isn't one, because it has no
 * values to fail.
 *
 * @typedef {{ keywordNode: JsonSchemaKeywordNode; node: Node; other: number | undefined }} Covered
 *
 * @type (document: LintDocument) => Covered[]
 */
export const coveredSchemas = (document) => {
  const relationsFrom = schemaRelations(document);

  /** @type Covered[] */
  const covered = [];
  for (const [schemaNode, keywords] of document.schemas) {
    const { implies: expressionImplies, excludes: expressionExcludes, comparable: mightImply } = relationsFrom(schemaNode);
    for (const { group, keywordNode } of keywords) {
      const { expression } = group;
      if (expression.op !== "one" || !expression.of.every(({ op }) => op === "apply")) {
        continue;
      }

      const valueNode = keywordNode.children[1];
      const itemNodes = valueNode.jsonType === "array" && valueNode.children.length === expression.of.length ? valueNode.children : undefined;
      const others = mightImply(expression.of);
      for (const [index, of] of expression.of.entries()) {
        if (expressionExcludes(of, { op: "pass" })) {
          continue;
        }

        const other = others(index).find((otherIndex) => expressionImplies(of, expression.of[otherIndex]));
        if (other !== undefined) {
          covered.push({ keywordNode, node: itemNodes?.[index] ?? keywordNode, other: itemNodes === undefined ? undefined : other });
        }
      }
    }
  }
  return covered;
};

/**
 * A keyword whose group is `one` of two or more schemas it applies
 * (`oneOf`) that all exclude each other (`excludes`), so at most one of
 * them can pass any value, and `any` of them would say the same. It's
 * with the schema it's in.
 *
 * @type (document: LintDocument) => { schemaNode: JsonSchemaNode; keywordNode: JsonSchemaKeywordNode }[]
 */
export const exclusiveSchemas = (document) => {
  const relationsFrom = schemaRelations(document);

  /** @type {{ schemaNode: JsonSchemaNode; keywordNode: JsonSchemaKeywordNode }[]} */
  const exclusive = [];
  for (const [schemaNode, keywords] of document.schemas) {
    const { excludes: expressionExcludes, overlapping: mightOverlap } = relationsFrom(schemaNode);
    for (const { group, keywordNode } of keywords) {
      const { expression } = group;
      if (expression.op !== "one" || expression.of.length < 2 || !expression.of.every(({ op }) => op === "apply")) {
        continue;
      }

      // Schemas that can't allow the same value exclude each other
      const { of } = expression;
      const others = mightOverlap(of);
      if (of.every((each, index) => others(index).every((other) => other < index || expressionExcludes(each, of[other])))) {
        exclusive.push({ schemaNode, keywordNode });
      }
    }
  }
  return exclusive;
};

/**
 * `implies`, `excludes`, and what rules pairs out for them, for the
 * schemas a schema's keywords apply, with the schemas they're about
 * ({@link schemaExpressions}).
 *
 * The schemas of a keyword are evaluated with the same dynamic scope, and
 * `implies` takes a schema two of them apply to have the same result in
 * both. That isn't so if one applies it through a resource that adds to
 * the dynamic scope and it reads the scope, like two lists of a
 * `$dynamicRef` with different items. So the schemas in a resource with a
 * dynamic anchor aren't known, unless it's the resource the keyword is
 * in, whose anchors are in scope already. A schema that isn't known is
 * only the same as itself.
 *
 * @typedef {{
 *   schemas: ReadonlyMap<string, Expression[]>;
 *   implies: ReturnType<typeof implies>;
 *   excludes: ReturnType<typeof excludes>;
 *   comparable: ReturnType<typeof comparable>;
 *   overlapping: ReturnType<typeof overlapping>;
 * }} SchemaRelations
 *
 * @type (document: LintDocument) => (schemaNode: JsonSchemaNode) => SchemaRelations
 */
const schemaRelations = (document) => {
  /** @type (schemas: ReadonlyMap<string, Expression[]>) => SchemaRelations */
  const relationsOf = (schemas) => ({
    schemas,
    implies: implies(schemas),
    excludes: excludes(schemas),
    comparable: comparable(schemas),
    overlapping: overlapping(schemas)
  });

  const all = schemaExpressions(document);
  const dynamic = dynamicResources(document.tree);
  if (dynamic.size === 0) {
    const relations = relationsOf(all);
    return () => relations;
  }

  /** @type Map<string, SchemaRelations> */
  const byResource = new Map();
  return (schemaNode) => {
    const resource = resourceOf(schemaNode.location);
    let relations = byResource.get(resource);
    if (relations === undefined) {
      relations = relationsOf(new Map([...all].filter(([location]) => {
        const other = resourceOf(location);
        return other === resource || !dynamic.has(other);
      })));
      byResource.set(resource, relations);
    }
    return relations;
  };
};

/**
 * What each schema in a document is, for `implies` and `excludes`: its keyword groups'
 * expressions, none for `true`, and `fail` for `false`. A schema with a
 * keyword that wasn't lowered (`isWhollyLowered`) isn't one of them,
 * because its groups aren't all it says.
 *
 * @type (document: LintDocument) => Map<string, Expression[]>
 */
const schemaExpressions = (document) => {
  const { tree, schemas: lowered } = document;
  /** @type Map<string, Expression[]> */
  const schemas = new Map();
  visit(tree, "json-schema", (node) => {
    const schemaNode = /** @type JsonSchemaNode */ (node);
    if (schemaNode.jsonType === "boolean") {
      schemas.set(schemaNode.location, schemaNode.value ? [] : [{ op: "fail" }]);
    } else {
      // A schema with a keyword that wasn't lowered isn't known
      const keywords = lowered.get(schemaNode);
      if (keywords !== undefined && isWhollyLowered(document, schemaNode, keywords)) {
        schemas.set(schemaNode.location, keywords.map(({ group }) => group.expression));
      }
    }
  });
  return schemas;
};

/**
 * The schemas something refers to, or could by a name: what each static
 * reference in a document and the documents it reaches finds, the root of
 * each resource in the document (`$id`), and what each of their anchors and
 * dynamic anchors is on. Without one of them, a reference to it finds
 * nothing.
 *
 * @type (document: LintDocument) => Set<Node>
 */
const referableSchemas = ({ tree, found }) => {
  /** @type Set<Node> */
  const referable = new Set();
  for (const result of found.values()) {
    if (result.status === "found") {
      referable.add(result.node);
    }
  }
  for (const resource of Object.values(tree.embedded)) {
    const root = /** @type JsonSchemaNode */ (resource.children[0]);
    referable.add(root);
    for (const pointer of [...Object.values(resource.anchors), ...Object.values(resource.dynamicAnchors)]) {
      const anchored = jsonPointerGet(pointer, root);
      if (anchored !== undefined) {
        referable.add(anchored);
      }
    }
  }
  return referable;
};

/**
 * Whether a node or anything in it is one of some nodes
 *
 * @type (node: Node, nodes: ReadonlySet<Node>) => boolean
 */
const hasAny = (node, nodes) => {
  let result = false;
  visit(node, (each) => {
    if (nodes.has(each)) {
      result = true;
      return EXIT;
    }
  });
  return result;
};

/**
 * Operations whose subexpressions apply to something in the instance, like
 * a property's value
 */
const childOps = new Set(["property", "eachProperty", "item", "eachItem", "contains", "itemSequence", "eachPropertyName"]);

/**
 * Whether an expression applies a schema to the instance it's evaluated
 * on, following the schemas it applies in place. A schema that isn't known
 * isn't followed.
 *
 * @type (expression: Expression, schema: string, schemas: ReadonlyMap<string, Expression[]>) => boolean
 */
const appliesInPlace = (expression, schema, schemas) => {
  /** @type Set<string> */
  const followed = new Set();

  /** @type (expression: Expression) => boolean */
  const applies = (expression) => {
    if (expression.op === "apply") {
      if (expression.schema === schema) {
        return true;
      } else if (followed.has(expression.schema)) {
        return false;
      }
      followed.add(expression.schema);
      return (schemas.get(expression.schema) ?? []).some(applies);
    }
    return !childOps.has(expression.op) && subexpressions(expression).some(applies);
  };
  return applies(expression);
};

/**
 * What an expression might do besides pass or fail, following the schemas
 * it applies: annotate, or mark properties or items of the instance it's
 * evaluated on. What a schema applied to a property or an item marks is
 * about that property or item, so it isn't counted. It's `unknown` if it
 * applies a schema that isn't known, or has an operation that could do
 * anything.
 *
 * @type (expression: Expression, schemas: ReadonlyMap<string, Expression[]>) => { annotates: boolean; marks: boolean; unknown: boolean }
 */
const effectsOf = (expression, schemas) => {
  const effects = { annotates: false, marks: false, unknown: false };

  /** @type Set<string> */
  const followed = new Set();

  /** @type (expression: Expression, inPlace: boolean) => void */
  const find = (expression, inPlace) => {
    switch (expression.op) {
      case "annotate":
      case "format":
        effects.annotates = true;
        break;
      case "opaque":
      case "dynamicApply":
      case "inline":
        effects.unknown = true;
        break;
      case "apply": {
        const groups = schemas.get(expression.schema);
        const key = `${inPlace}\0${expression.schema}`;
        if (groups === undefined) {
          effects.unknown = true;
        } else if (!followed.has(key)) {
          followed.add(key);
          for (const group of groups) {
            find(group, inPlace);
          }
        }
        break;
      }
      case "property":
      case "eachProperty":
      case "item":
      case "eachItem":
      case "contains":
      case "itemSequence":
      case "eachPropertyName":
        effects.marks ||= inPlace && expression.op !== "eachPropertyName" && !(expression.op === "contains" && expression.marks === false);
        for (const subexpression of subexpressions(expression)) {
          find(subexpression, false);
        }
        break;
      default:
        for (const subexpression of subexpressions(expression)) {
          find(subexpression, inPlace);
        }
    }
  };
  find(expression, true);

  return effects;
};
