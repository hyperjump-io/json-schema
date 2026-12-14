/**
 * What the optimizer and `implies` know about the limits of `range`,
 * `stringLength`, `itemCount`, and `propertyCount`. A count's limits are
 * limits that are never exclusive. A limit that's left out isn't checked,
 * so it allows the most.
 *
 * @typedef {{ min?: number; max?: number; exclusiveMin?: boolean; exclusiveMax?: boolean }} RangeLimits
 */

/**
 * The limits that allow only what both allow: the greater minimum and the
 * lesser maximum, exclusive if either equal one is
 *
 * @type (a: RangeLimits, b: RangeLimits) => RangeLimits
 */
export const intersectLimits = (a, b) => {
  /** @type RangeLimits */
  const result = {};
  const [min, exclusiveMin] = compareLimit(a.min, a.exclusiveMin, b.min, b.exclusiveMin, 1) >= 0
    ? [a.min, a.exclusiveMin]
    : [b.min, b.exclusiveMin];
  const [max, exclusiveMax] = compareLimit(a.max, a.exclusiveMax, b.max, b.exclusiveMax, -1) >= 0
    ? [a.max, a.exclusiveMax]
    : [b.max, b.exclusiveMax];
  if (min !== undefined) {
    result.min = min;
    if (exclusiveMin) {
      result.exclusiveMin = true;
    }
  }
  if (max !== undefined) {
    result.max = max;
    if (exclusiveMax) {
      result.exclusiveMax = true;
    }
  }
  return result;
};

/**
 * Whether one's limits are at least as tight as another's, so everything
 * the first allows, the second allows
 *
 * @type (a: RangeLimits, b: RangeLimits) => boolean
 */
export const limitsImply = (a, b) => {
  return compareLimit(a.min, a.exclusiveMin, b.min, b.exclusiveMin, 1) >= 0
    && compareLimit(a.max, a.exclusiveMax, b.max, b.exclusiveMax, -1) >= 0;
};

/**
 * Whether nothing is allowed by both: one's minimum is above the other's
 * maximum, or they're equal and either is exclusive
 *
 * @type (a: RangeLimits, b: RangeLimits) => boolean
 */
export const limitsExclude = (a, b) => isAbove(a, b) || isAbove(b, a);

/**
 * Whether a number, or a count, is allowed by the limits
 *
 * @type (number: number, limits: RangeLimits) => boolean
 */
export const isWithinLimits = (number, { min, max, exclusiveMin, exclusiveMax }) => {
  return (min === undefined || (exclusiveMin ? number > min : number >= min))
    && (max === undefined || (exclusiveMax ? number < max : number <= max));
};

/**
 * Whether an integer is allowed by the limits. Past 2^53, where every
 * number is an integer but adding 1 isn't exact, it's taken to be.
 *
 * @type (limits: RangeLimits) => boolean
 */
export const hasInteger = (limits) => {
  const { min, max } = limits;
  if (min === undefined || max === undefined || Math.abs(min) > Number.MAX_SAFE_INTEGER || Math.abs(max) > Number.MAX_SAFE_INTEGER) {
    return true;
  }
  const least = limits.exclusiveMin ? Math.floor(min) + 1 : Math.ceil(min);
  return isWithinLimits(least, limits);
};

/**
 * Which of two minimums (`direction` 1) or two maximums (-1) allows less:
 * positive if the first does, negative if the second does, and 0 if
 * they're the same. At the same value, an exclusive limit allows less.
 *
 * @type (a: number | undefined, aExclusive: boolean | undefined, b: number | undefined, bExclusive: boolean | undefined, direction: 1 | -1) => number
 */
const compareLimit = (a, aExclusive, b, bExclusive, direction) => {
  if (a === undefined || b === undefined) {
    return a === b ? 0 : a === undefined ? -1 : 1;
  } else if (a !== b) {
    return (a - b) * direction;
  }
  return Number(!!aExclusive) - Number(!!bExclusive);
};

/** @type (a: RangeLimits, b: RangeLimits) => boolean */
const isAbove = (a, b) => {
  return a.min !== undefined && b.max !== undefined
    && (a.min > b.max || (a.min === b.max && (a.exclusiveMin === true || b.exclusiveMax === true)));
};
