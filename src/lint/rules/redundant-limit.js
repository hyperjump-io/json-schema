import { boundsInPlace, tightestMax, tightestMin } from "../bounds.js";
import { documentForLint } from "../document.js";
import { keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";

/**
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 * @import { Bound } from "../bounds.js"
 * @import { LoweredKeyword } from "../lower.d.ts"
 */

/**
 * Limits are what `range`, `stringLength`, `itemCount`, and `propertyCount`
 * say, from whichever keywords lowered to them, so no keyword is named. A
 * schema's own limit has no effect if another that has to pass with it
 * (`boundsInPlace`) allows no more, and it's all its keyword lowers to. One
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
  for (const [schemaNode, keywords] of document.schemas) {
    const limits = boundsInPlace(keywordsThatMustPass(schemaNode, keywords, schemas));
    for (const type of /** @type const */ (["number", "string", "array", "object"])) {
      const { min, max } = limits[type];
      for (const [bounds, tightest, tighter] of /** @type const */ ([[max, tightestMax, "lower"], [min, tightestMin, "higher"]])) {
        for (const bound of bounds) {
          const limit = bound.via === undefined && bound.alone ? makingRedundant(bound, bounds, tightest) : undefined;
          if (limit === undefined) {
            continue;
          }

          let reason;
          if (bound.value !== limit.value) {
            reason = `${limit.label} is ${tighter}`;
          } else if (limit.exclusive && !bound.exclusive) {
            reason = `${limit.label} excludes the same value`;
          } else {
            reason = `${limit.label} is the same`;
          }
          file.message(`${bound.label} has no effect, because ${reason}`, { ancestors: [bound.keywordNode] });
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
