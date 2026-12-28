import { operationsOf } from "../analysis.js";
import { boundsInPlace, fromSameApplied, namesOf, second, tightestMax, tightestMin } from "../bounds.js";
import { documentForLint } from "../document.js";
import { keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";
import { list } from "../list.js";
import { fewestProperties, propertiesText, propertyAlternatives } from "../required-properties.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 * @import { Bound } from "../bounds.js"
 * @import { LoweredKeyword } from "../lower.d.ts"
 */

/**
 * Limits are what `range`, `stringLength`, `itemCount`, `propertyCount`
 * (`boundsOf`), and `contains` say, from whichever keywords lowered to them,
 * and required properties are `hasProperty`, so no keyword is named. The
 * limits of schemas that have to pass with the schema count too
 * (`boundsInPlace`), except that limits from the same applied schema are
 * reported there, and so is a `maxProperties` that what's required in its
 * applied schema is already too many for.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const contradictoryLimits = lintRule({ origin: "json-schema-lint:contradictory-limits", url: "https://hyperjump.io/json-schema/linting/rules/contradictory-limits/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  const lowered = document.schemas;
  /** @type Map<string, LoweredKeyword[]> */
  const schemas = new Map([...lowered].map(([schemaNode, keywords]) => [schemaNode.location, keywords]));
  /** @type Map<string, JsonSchemaNode> */
  const schemaNodes = new Map([...lowered.keys()].map((schemaNode) => [schemaNode.location, schemaNode]));

  // Whether an applied schema requires more properties than a limit on its
  // own, so it's reported there
  /** @type (schema: string, limit: number) => boolean */
  const requiresMoreThan = (schema, limit) => {
    const schemaNode = /** @type JsonSchemaNode */ (schemaNodes.get(schema));
    const alternatives = propertyAlternatives(schemaNode, schemas.get(schema) ?? [], schemas);
    return alternatives.length > 0 && fewestProperties(alternatives).count > limit;
  };

  for (const [schemaNode, keywords] of lowered) {
    const bounds = boundsInPlace(keywordsThatMustPass(schemaNode, keywords, schemas));
    /** @type [string, JsonSchemaKeywordNode][] */
    const containsMessages = [];

    for (const { group, keywordNode, cameFrom } of keywords) {
      for (const operation of operationsOf(group.expression)) {
        if (operation.op === "contains" && operation.max !== null && operation.min > operation.max) {
          // A limit that came from `contains` alone is what it has without
          // one (`min: 1`), so it's said as what `contains` requires
          const minNodes = cameFrom(operation, "min");
          const maxNodes = cameFrom(operation, "max");
          const maxNode = /** @type JsonSchemaKeywordNode */ (maxNodes.at(-1));
          if (!minNodes.includes(keywordNode) && !maxNodes.includes(keywordNode)) {
            const node = second(/** @type JsonSchemaKeywordNode */ (minNodes.at(-1)), maxNode);
            containsMessages.push([`${namesOf(minNodes)} is greater than ${namesOf(maxNodes)}, so no array is valid`, node]);
          } else if (!maxNodes.includes(keywordNode)) {
            const items = operation.min === 1 ? "item" : "items";
            const requires = `${namesOf(minNodes)} requires at least ${operation.min} matching ${items}`;
            containsMessages.push([`${namesOf(maxNodes)} is ${operation.max}, but ${requires}, so no array is valid`, maxNode]);
          }
        }
      }
    }

    const min = tightestMin(bounds.number.min);
    const max = tightestMax(bounds.number.max);
    if (min && max && !fromSameApplied(min, max)) {
      const node = second(min.keywordNode, max.keywordNode);
      if (min.value > max.value) {
        file.message(`${min.label} is greater than ${max.label}, so no number is valid`, { ancestors: [node] });
      } else if (min.value === max.value && (min.exclusive || max.exclusive)) {
        file.message(`${min.label} is equal to ${max.label}, so no number is valid`, { ancestors: [node] });
      }
    }

    for (const type of /** @type const */ (["string", "array", "object"])) {
      const countMin = tightestMin(bounds[type].min);
      const countMax = tightestMax(bounds[type].max);
      if (countMin && countMax && !fromSameApplied(countMin, countMax) && countMin.value > countMax.value) {
        const node = second(countMin.keywordNode, countMax.keywordNode);
        file.message(`${countMin.label} is greater than ${countMax.label}, so no ${type} is valid`, { ancestors: [node] });
      }
    }

    for (const [reason, node] of containsMessages) {
      file.message(reason, { ancestors: [node] });
    }

    // Every way to pass the schema requires more properties than are
    // allowed. The message on the limit doesn't name the keywords that
    // require them, and each of those names the others, so it's clear any of
    // them could change.
    const alternatives = bounds.object.max.length > 0 ? propertyAlternatives(schemaNode, keywords, schemas) : [];
    const fewest = alternatives.length > 0 ? fewestProperties(alternatives) : undefined;
    /** @type (bound: Bound) => boolean */
    const isExceeded = ({ value, via }) => {
      return fewest !== undefined && fewest.count > value && (via === undefined || !requiresMoreThan(via, value));
    };
    // The schema's own first, because it's easier to follow
    const exceeded = bounds.object.max.filter(isExceeded);
    const maxProperties = tightestMax(exceeded.filter(({ via }) => via === undefined)) ?? tightestMax(exceeded);
    if (maxProperties && fewest) {
      const count = propertiesText(fewest);
      const are = fewest.count === 1 ? "is" : "are";
      const allowed = `but ${maxProperties.label} allows at most ${maxProperties.value}, so no object is valid`;
      file.message(`${count} ${are} required, ${allowed}`, { ancestors: [maxProperties.keywordNode] });

      const requiring = new Set(alternatives.flatMap(({ keywordNodes }) => [...keywordNodes]));
      const children = /** @type JsonSchemaKeywordNode[] */ (schemaNode.jsonType === "object" ? schemaNode.children : []);
      const keywordNodes = children.filter((keywordNode) => requiring.has(keywordNode));
      // The keyword that applies the limit already has the message about it
      for (const keywordNode of keywordNodes.filter((keywordNode) => keywordNode !== maxProperties.keywordNode)) {
        const others = keywordNodes.filter((other) => other !== keywordNode);
        const requires = others.length === 0 ? "requires" : "require";
        file.message(`${list([keywordNode, ...others].map(nameOf))} ${requires} ${count}, ${allowed}`, { ancestors: [keywordNode] });
      }
    }
  }
});

export default contradictoryLimits;

/** @type (keywordNode: JsonSchemaKeywordNode) => string */
const nameOf = (keywordNode) => `'${keywordNode.children[0].value}'`;
