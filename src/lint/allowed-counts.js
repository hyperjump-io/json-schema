import { allowsNothing } from "./allows-nothing.js";
import { operationsOf, propertyOperations } from "./analysis.js";
import { nameInPlace } from "./bounds.js";

/**
 * @import { Bound } from "./bounds.js"
 * @import { LintDocument } from "./document.d.ts"
 * @import { MustPass } from "./in-place.js"
 */

// Limits on how many items or properties there are, from keywords that
// aren't about how many, like `items: false`

/**
 * How many items `contains` requires to match, which is how many there have
 * to be. It's what `contains` requires unless a sibling says so.
 *
 * @type (entry: MustPass) => Bound[]
 */
export const matchingItemsRequired = (entry) => {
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
export const itemsAllowed = (document, entry) => {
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
export const propertiesAllowed = (document, mustPass) => {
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

/**
 * How many items are allowed, for a message
 *
 * @type (count: number) => string
 */
export const atMostItems = (count) => count === 0 ? "no items" : `at most ${count} ${count === 1 ? "item" : "items"}`;

/**
 * How many properties are allowed, for a message
 *
 * @type (count: number) => string
 */
export const atMostProperties = (count) => count === 0 ? "no properties" : `at most ${count} ${count === 1 ? "property" : "properties"}`;
