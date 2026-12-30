import { hasMultiple } from "../../kernel/limits.js";
import { allowsNothing } from "../allows-nothing.js";
import { operationsOf, propertyOperations, typeIsOf } from "../analysis.js";
import { boundsInPlace, nameInPlace, namesOf, second, tightestMax, tightestMin } from "../bounds.js";
import { documentForLint } from "../document.js";
import { branchesInPlace, keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";
import { list } from "../list.js";
import { fewestProperties, propertiesText, propertyAlternatives } from "../required-properties.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 * @import { Bound } from "../bounds.js"
 * @import { LintDocument } from "../document.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
 * @import { MustPass } from "../in-place.js"
 */

/**
 * Limits are what `range`, `stringLength`, `itemCount`, `propertyCount`
 * (`boundsOf`), and `contains` say, from whichever keywords lowered to them,
 * and required properties are `hasProperty`, so no keyword is named. The
 * limits of schemas that have to pass with the schema count too
 * (`boundsInPlace`), except that limits from the same applied schema are
 * reported there, and so is a `maxProperties` that what's required in its
 * applied schema is already too many for. A schema for items that allows
 * nothing, like `items: false`, limits how many there are too, and so does
 * one for properties, like `additionalProperties: false`. What `contains`
 * requires to match is a limit on how many items there are. Limits on numbers
 * also have to allow an integer or a multiple if one is required. A branch,
 * like one of `anyOf`, is checked with what has to pass with it
 * (`branchesInPlace`).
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

  // The fewest properties that have to be there, if it's more than a limit
  // on them allows
  /** @type (schemaNode: JsonSchemaNode, mustPass: MustPass[]) => { fewest: { count: number; exact: boolean }; max: Bound } | undefined */
  const requiredTooMany = (schemaNode, mustPass) => {
    const max = tightestMax(boundsInPlace(mustPass).object.max);
    const alternatives = max ? propertyAlternatives(schemaNode, mustPass.map(({ keyword }) => keyword), schemas) : [];
    const fewest = alternatives.length > 0 ? fewestProperties(alternatives) : undefined;
    return max && fewest && fewest.count > max.value ? { fewest, max } : undefined;
  };

  for (const [schemaNode, keywords] of lowered) {
    const mustPass = keywordsThatMustPass(schemaNode, keywords, schemas);
    const bounds = boundsInPlace(mustPass);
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

    const contradictions = contradictionsIn(document, mustPass);
    for (const { reason, type, node } of contradictions) {
      file.message(`${reason}, so no ${type} is valid`, { ancestors: [node] });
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

    // If no value of a type is valid, or none matches the branch on its own,
    // that's what's reported
    const invalid = new Set(contradictions.map(({ kind }) => kind));
    if (maxProperties) {
      invalid.add("object");
    }
    for (const branch of branchesInPlace(mustPass, schemaNodes, schemas)) {
      const together = [...mustPass, ...branch.mustPass];
      const unmatched = new Set([...invalid, ...contradictionsIn(document, branch.mustPass).map(({ kind }) => kind)]);
      for (const { reason, type, kind, from } of contradictionsIn(document, together)) {
        if (!unmatched.has(kind) && from.some(({ branch }) => branch !== undefined)) {
          file.message(`${reason}, so no ${type} matches ${branch.name}`, { ancestors: [branch.node] });
          unmatched.add(kind);
        }
      }

      const tooMany = unmatched.has("object") ? undefined : requiredTooMany(schemaNode, together);
      const fromSameSchema = mustPass.filter(({ via }) => branch.via !== undefined && via === branch.via);
      if (tooMany && !requiredTooMany(schemaNode, [...fromSameSchema, ...branch.mustPass])) {
        const { fewest, max } = tooMany;
        const are = fewest.count === 1 ? "is" : "are";
        file.message(`${propertiesText(fewest)} ${are} required, but ${max.label} allows at most ${max.value}, so no object matches ${branch.name}`, { ancestors: [branch.node] });
      }
    }
  }
});

export default contradictoryLimits;

/**
 * Limits that no value of a type is within. `type` is what a message calls
 * the type, and `kind` is the type it limits, which is `number` for integers.
 * `from` is where what contradicts each other is from.
 *
 * @typedef {{
 *   reason: string;
 *   type: "number" | "integer" | "string" | "array" | "object";
 *   kind: "number" | "string" | "array" | "object";
 *   node: JsonSchemaKeywordNode;
 *   from: { via?: string; branch?: string }[];
 * }} Contradiction
 */

/**
 * The contradictions between the limits of keywords that have to pass
 * together, except ones that are all from the same applied schema, which are
 * reported there. Too many required properties for `maxProperties` isn't
 * included.
 *
 * @type (document: LintDocument, mustPass: MustPass[]) => Contradiction[]
 */
const contradictionsIn = (document, mustPass) => {
  const bounds = boundsInPlace(mustPass);
  /** @type Contradiction[] */
  const result = [];

  const min = tightestMin(bounds.number.min);
  const max = tightestMax(bounds.number.max);
  if (min && max) {
    const node = second(min.keywordNode, max.keywordNode);
    if (min.value > max.value || (min.value === max.value && (min.exclusive || max.exclusive))) {
      const comparison = min.value > max.value ? "greater than" : "equal to";
      result.push({ reason: `${min.label} is ${comparison} ${max.label}`, type: "number", kind: "number", node, from: [min, max] });
    } else {
      const divisors = divisorsNotAllowed(min, max, mustPass);
      if (divisors.length > 0) {
        const isInteger = divisors.some(({ divisor }) => divisor === undefined);
        const multiples = divisors.flatMap(({ divisor }) => divisor === undefined ? [] : [String(divisor)]);
        const multiple = multiples.length === 0 ? undefined : `multiple of ${list(multiples)}`;
        const what = isInteger && multiple ? `integer that's a ${multiple}` : multiple ?? "integer";
        result.push({
          reason: `No ${what} is between ${min.label} and ${max.label}`,
          type: isInteger ? "integer" : "number",
          kind: "number",
          node,
          from: [min, max, ...divisors]
        });
      }
    }
  }

  for (const type of /** @type const */ (["string", "array", "object"])) {
    const countMin = tightestMin(bounds[type].min);
    const countMax = tightestMax(bounds[type].max);
    if (countMin && countMax && countMin.value > countMax.value) {
      const node = second(countMin.keywordNode, countMax.keywordNode);
      result.push({ reason: `${countMin.label} is greater than ${countMax.label}`, type, kind: type, node, from: [countMin, countMax] });
    }
  }

  const minItems = tightestMin(bounds.array.min);
  const maxFromItems = tightestMax(mustPass.flatMap((entry) => itemsAllowed(document, entry)));
  if (minItems && maxFromItems && minItems.value > maxFromItems.value) {
    const { value, label } = maxFromItems;
    const allows = value === 0 ? "no items" : `at most ${value} ${value === 1 ? "item" : "items"}`;
    const node = second(minItems.keywordNode, maxFromItems.keywordNode);
    result.push({ reason: `${minItems.label} is ${minItems.value}, but ${label} allows ${allows}`, type: "array", kind: "array", node, from: [minItems, maxFromItems] });
  }

  const minMatching = tightestMin(mustPass.flatMap(matchingItemsRequired));
  const maxItems = tightestMax([...bounds.array.max, ...maxFromItems ? [maxFromItems] : []]);
  if (minMatching && maxItems && minMatching.value > maxItems.value) {
    const requires = `requires at least ${minMatching.value} matching ${minMatching.value === 1 ? "item" : "items"}`;
    const allows = maxItems.value === 0 ? "no items" : `at most ${maxItems.value}`;
    const node = second(minMatching.keywordNode, maxItems.keywordNode);
    result.push({ reason: `${minMatching.label} ${requires}, but ${maxItems.label} allows ${allows}`, type: "array", kind: "array", node, from: [minMatching, maxItems] });
  }

  const minProperties = tightestMin(bounds.object.min);
  const allowedProperties = minProperties && propertiesAllowed(document, mustPass);
  if (minProperties && allowedProperties && minProperties.value > allowedProperties.count) {
    const { count, rejecting } = allowedProperties;
    const labels = [...new Set(rejecting.map(nameInPlace))];
    const allow = labels.length === 1 ? "allows" : "allow";
    const allowed = count === 0 ? "no properties" : `at most ${count} ${count === 1 ? "property" : "properties"}`;
    const node = second(minProperties.keywordNode, rejecting[0].applying ?? rejecting[0].keyword.keywordNode);
    result.push({ reason: `${minProperties.label} is ${minProperties.value}, but ${list(labels)} ${allow} ${allowed}`, type: "object", kind: "object", node, from: [minProperties, ...rejecting] });
  }

  return result.filter(({ from: [{ via }, ...rest] }) => via === undefined || rest.some((other) => other.via !== via));
};

/** @typedef {{ divisor?: number; via?: string; branch?: string }} Divisor */

/**
 * What a number has to be a multiple of that the limits allow no multiple
 * of, like `multipleOf`, or an integer, which has no `divisor`. It's the
 * first one that's enough on its own, or all of them if the limits only
 * don't allow a multiple of every one.
 *
 * @type (min: Bound, max: Bound, mustPass: MustPass[]) => Divisor[]
 */
const divisorsNotAllowed = (min, max, mustPass) => {
  /** @type Divisor[] */
  const divisors = [];
  for (const { keyword, via, branch } of mustPass) {
    const types = typeIsOf([keyword])?.types;
    if (types?.has("integer") && !types.has("number")) {
      divisors.push({ via, branch });
    }
    for (const operation of operationsOf(keyword.group.expression)) {
      if (operation.op === "multipleOf") {
        divisors.push({ divisor: operation.divisor, via, branch });
      }
    }
  }

  const limits = { min: min.value, max: max.value, exclusiveMin: min.exclusive, exclusiveMax: max.exclusive };
  /** @type (divisors: Divisor[]) => boolean */
  const areAllowed = (divisors) => divisors.length === 0 || hasMultiple(limits, divisors.map(({ divisor }) => divisor ?? 1));
  const enough = divisors.find((divisor) => !areAllowed([divisor]));
  if (enough !== undefined) {
    return [enough];
  }
  return areAllowed(divisors) ? [] : divisors;
};

/**
 * How many items `contains` requires to match, which is how many there have
 * to be. It's what `contains` requires unless a sibling says so.
 *
 * @type (entry: MustPass) => Bound[]
 */
const matchingItemsRequired = (entry) => {
  const { keyword, applying, via, branch } = entry;
  return operationsOf(keyword.group.expression).flatMap((operation) => {
    if (operation.op !== "contains") {
      return [];
    }

    const keywordNode = keyword.cameFrom(operation, "min").at(-1) ?? keyword.keywordNode;
    return [{
      value: operation.min,
      exclusive: false,
      label: nameInPlace({ ...entry, keyword: { ...keyword, keywordNode } }),
      keywordNode: applying ?? keywordNode,
      limitNodes: [keywordNode],
      alone: false,
      via,
      branch
    }];
  });
};

/**
 * The limits a keyword puts on how many items an array has by not allowing
 * anything for some of them, like `items: false`. `unevaluatedItems` isn't
 * included, because which items it's for depends on the array.
 *
 * @type (document: LintDocument, entry: MustPass) => Bound[]
 */
const itemsAllowed = (document, entry) => {
  const { keyword: { group, keywordNode }, applying, via, branch } = entry;
  return operationsOf(group.expression).flatMap((operation) => {
    // The first item it's for, which is how many can come before it
    let first;
    if (operation.op === "item") {
      first = operation.index;
    } else if (operation.op === "eachItem" && "from" in operation) {
      first = operation.from;
    } else {
      return [];
    }

    if (!allowsNothing(document, operation.of)) {
      return [];
    }

    return [{
      value: first,
      exclusive: false,
      label: nameInPlace(entry),
      keywordNode: applying ?? keywordNode,
      limitNodes: [keywordNode],
      alone: false,
      via,
      branch
    }];
  });
};

/**
 * The fewest properties that keywords like `additionalProperties: false`
 * allow, and the keywords that say so: the one that only allows the
 * properties others name, and any that don't allow some of those, like
 * `properties` with `false`. It's undefined if nothing limits them that way.
 * One that leaves out the names a pattern matches doesn't, unless the
 * pattern's properties aren't allowed either. `unevaluatedProperties` isn't
 * included, because which properties it's for depends on the object.
 *
 * @type (document: LintDocument, mustPass: MustPass[]) => { count: number; rejecting: MustPass[] } | undefined
 */
const propertiesAllowed = (document, mustPass) => {
  const keywords = mustPass.map(({ keyword }) => keyword);
  const entries = new Map(mustPass.map((entry) => [entry.keyword, entry]));

  let result;
  for (const entry of mustPass) {
    for (const operation of operationsOf(entry.keyword.group.expression)) {
      if (operation.op !== "eachProperty" || !("except" in operation.select) || !allowsNothing(document, operation.of)) {
        continue;
      }

      const { names, patterns } = operation.select.except;
      const rejectingPatterns = patterns.map((pattern) => mustPass.find(({ keyword, schema }) => {
        return schema === entry.schema && operationsOf(keyword.group.expression).some((other) => {
          return other.op === "eachProperty" && "pattern" in other.select && other.select.pattern === pattern && allowsNothing(document, other.of);
        });
      }));
      if (rejectingPatterns.includes(undefined)) {
        continue;
      }

      let count = 0;
      const rejecting = new Set([entry, .../** @type MustPass[] */ (rejectingPatterns)]);
      for (const name of new Set(names)) {
        const rejectingName = (propertyOperations(keywords, name) ?? [])
          .filter(({ of }) => allowsNothing(document, of))
          .map(({ keyword }) => /** @type MustPass */ (entries.get(keyword)));
        // One from the same schema, if there is one, because it's closer
        const found = rejectingName.find(({ schema }) => schema === entry.schema) ?? rejectingName[0];
        if (found === undefined) {
          count++;
        } else {
          rejecting.add(found);
        }
      }

      if (result === undefined || count < result.count) {
        result = { count, rejecting: [...rejecting] };
      }
    }
  }
  return result;
};

/** @type (keywordNode: JsonSchemaKeywordNode) => string */
const nameOf = (keywordNode) => `'${keywordNode.children[0].value}'`;
