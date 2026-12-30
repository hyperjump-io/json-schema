import { atMostItems, atMostProperties, itemsAllowed, matchingItemsRequired, propertiesAllowed } from "../allowed-counts.js";
import { boundsInPlace, nameInPlace, tightestMax, tightestMin } from "../bounds.js";
import { documentForLint } from "../document.js";
import { keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";
import { list } from "../list.js";
import { fewestProperties, propertiesText, propertyAlternatives } from "../required-properties.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 * @import { Bound } from "../bounds.js"
 * @import { MustPass } from "../in-place.js"
 * @import { LoweredKeyword } from "../lower.d.ts"
 */

/**
 * Limits are what `range`, `stringLength`, `itemCount`, and `propertyCount`
 * say, from whichever keywords lowered to them, so no keyword is named. A
 * schema's own limit has no effect if another that has to pass with it
 * (`boundsInPlace`) allows no more, and it's all its keyword lowers to. A
 * limit on how many items or properties there are also has none if other
 * keywords already require or allow that many, like `required` or
 * `items: false`. One
 * in an applied schema isn't reported, because that schema can be used
 * where nothing else limits the value.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const redundantLimit = lintRule({ origin: "json-schema-lint:redundant-limit", url: "https://hyperjump.io/json-schema/linting/rules/redundant-limit/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  /** @type Map<string, LoweredKeyword[]> */
  const schemas = new Map([...document.schemas].map(([schemaNode, keywords]) => [schemaNode.location, keywords]));

  // Why a limit on how many items or properties there are is already met by
  // what keywords that aren't limits require or allow, if it is
  /** @type (type: string, tighter: "lower" | "higher", bound: Bound, schemaNode: JsonSchemaNode, mustPass: MustPass[]) => string | undefined */
  const countReason = (type, tighter, { value, keywordNode }, schemaNode, mustPass) => {
    if (type === "array" && tighter === "higher") {
      const required = tightestMin(mustPass.flatMap(matchingItemsRequired));
      return required !== undefined && required.value >= value
        ? `${required.label} already requires ${required.value} ${required.value === 1 ? "item" : "items"}`
        : undefined;
    }

    if (type === "array") {
      const allowed = tightestMax(mustPass.flatMap((entry) => itemsAllowed(document, entry)));
      return allowed !== undefined && allowed.value <= value ? `${allowed.label} already allows ${atMostItems(allowed.value)}` : undefined;
    }

    if (type === "object" && tighter === "higher") {
      const others = (document.schemas.get(schemaNode) ?? []).filter((keyword) => keyword.keywordNode !== keywordNode);
      // If no object is valid, contradictory-limits reports it
      const alternatives = propertyAlternatives(schemaNode, others, schemas);
      const fewest = alternatives.length > 0 ? fewestProperties(alternatives) : undefined;
      if (fewest === undefined || fewest.count < value) {
        return;
      }

      const requiring = new Set(alternatives.flatMap(({ keywordNodes }) => [...keywordNodes]));
      const children = /** @type JsonSchemaKeywordNode[] */ (schemaNode.jsonType === "object" ? schemaNode.children : []);
      const names = children.filter((node) => requiring.has(node)).map((node) => `'${node.children[0].value}'`);
      return `${list(names)} already ${names.length === 1 ? "requires" : "require"} ${propertiesText(fewest)}`;
    }

    if (type === "object") {
      const allowed = propertiesAllowed(document, mustPass);
      if (allowed === undefined || allowed.count > value) {
        return;
      }

      const names = [...new Set(allowed.rejecting.map(nameInPlace))];
      return `${list(names)} already ${names.length === 1 ? "allows" : "allow"} ${atMostProperties(allowed.count)}`;
    }
  };

  for (const [schemaNode, keywords] of document.schemas) {
    const mustPass = keywordsThatMustPass(schemaNode, keywords, schemas);
    const limits = boundsInPlace(mustPass);
    for (const type of /** @type const */ (["number", "string", "array", "object"])) {
      const { min, max } = limits[type];
      for (const [bounds, tightest, tighter] of /** @type const */ ([[max, tightestMax, "lower"], [min, tightestMin, "higher"]])) {
        for (const bound of bounds.filter(({ via, alone }) => via === undefined && alone)) {
          const limit = makingRedundant(bound, bounds, tightest);
          const reason = limit === undefined
            ? countReason(type, tighter, bound, schemaNode, mustPass)
            : limitReason(limit, bound, tighter);
          if (reason !== undefined) {
            file.message(`${bound.label} has no effect, because ${reason}`, { ancestors: [bound.keywordNode] });
          }
        }
      }
    }
  }
});

export default redundantLimit;

/**
 * The limit that makes one of a schema's own limits redundant, if there is
 * one. Another of the schema's own comes first, because it's closer. If two
 * of its own are the same, only one is redundant.
 *
 * @type (bound: Bound, bounds: Bound[], tightest: (bounds: Bound[]) => Bound | undefined) => Bound | undefined
 */
const makingRedundant = (bound, bounds, tightest) => {
  const others = bounds.filter((other) => other !== bound && !other.limitNodes.some((node) => bound.limitNodes.includes(node)));

  /** @type (limit: Bound) => boolean */
  const isSame = ({ value, exclusive }) => value === bound.value && exclusive === bound.exclusive;
  /** @type (limit: Bound) => boolean */
  const isTighter = (limit) => !isSame(limit) && tightest([bound, limit]) === limit;

  const own = tightest(others.filter(({ via }) => via === undefined));
  if (own !== undefined && (isTighter(own) || (isSame(own) && bounds.indexOf(own) < bounds.indexOf(bound)))) {
    return own;
  }

  const applied = tightest(others.filter(({ via }) => via !== undefined));
  return applied !== undefined && (isTighter(applied) || isSame(applied)) ? applied : undefined;
};

/**
 * Why a limit makes another redundant
 *
 * @type (limit: Bound, bound: Bound, tighter: "lower" | "higher") => string
 */
const limitReason = (limit, bound, tighter) => {
  if (bound.value !== limit.value) {
    return `${limit.label} is ${tighter}`;
  }
  return limit.exclusive && !bound.exclusive ? `${limit.label} excludes the same value` : `${limit.label} is the same`;
};
