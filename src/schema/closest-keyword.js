/**
 * @import { Dialect } from "../dialect.d.ts"
 */

// Suggesting a keyword for a name that isn't one, for the resolver's error
// in a dialect where unknown keywords are errors, and `unknown-keyword`'s
// warning in the others, and a property's name for one a schema doesn't
// describe, for `unknown-value`. It isn't part of the API.

/**
 * The number of insertions, deletions, substitutions, and swaps of
 * neighbors that make one name the other (optimal string alignment)
 *
 * @type (a: string, b: string) => number
 */
const distance = (a, b) => {
  /** @type number[][] */
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) {
    d[0][j] = j;
  }
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
};

/**
 * What keywords are called in dialects that call them something else, or
 * what those dialects have instead
 *
 * @type Record<string, string[]>
 */
const otherNames = {
  $defs: ["definitions"],
  definitions: ["$defs"],
  dependencies: ["dependentRequired", "dependentSchemas"],
  dependentRequired: ["dependencies"],
  dependentSchemas: ["dependencies"],
  $dynamicRef: ["$recursiveRef"],
  $recursiveRef: ["$dynamicRef"],
  $dynamicAnchor: ["$recursiveAnchor"],
  $recursiveAnchor: ["$dynamicAnchor"],
  prefixItems: ["items"],
  additionalItems: ["items"]
};

/**
 * The end of a message about a name that isn't a keyword in a dialect,
 * which suggests what the dialect calls it, or else the keyword it's most
 * likely a misspelling of. It's empty if there's nothing to suggest.
 *
 * @type (name: string, dialect: Dialect) => string
 */
export const didYouMean = (name, dialect) => {
  const renamed = Object.hasOwn(otherNames, name) ? otherNames[name].filter((other) => Object.hasOwn(dialect.keywords, other)) : [];
  const closest = closestName(name, ["$schema", ...Object.keys(dialect.keywords)]);
  const suggestions = renamed.length === 0 && closest !== undefined ? [closest] : renamed;
  return suggestions.length === 0 ? "" : `. Did you mean ${suggestions.map((suggestion) => `'${suggestion}'`).join(" or ")}?`;
};

/**
 * The one of `names` that a name is most likely a misspelling of, if any
 *
 * @type (name: string, names: string[]) => string | undefined
 */
export const closestName = (name, names) => {
  const allowed = name.length < 5 ? 1 : 2;
  let result;
  let best = Infinity;
  for (const other of names) {
    const candidate = distance(name.toLowerCase(), other.toLowerCase());
    if (candidate <= allowed && candidate < best) {
      result = other;
      best = candidate;
    }
  }
  return result;
};
