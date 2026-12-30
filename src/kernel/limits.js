import { decimal } from "./multiple-of.js";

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
 * Whether the limits allow a multiple of every one of `divisors`, as the
 * decimals they're written as, like `multipleOf`. An integer is a multiple
 * of 1. Every multiple of them is a multiple of their least common
 * multiple, so it's whether the limits allow one of those. It's worked out
 * with the decimals' digits, so it's exact.
 *
 * @type (limits: RangeLimits, divisors: number[]) => boolean
 */
export const hasMultiple = (limits, divisors) => {
  const { min, max } = limits;
  if (min === undefined || max === undefined) {
    return true;
  }

  // Every number as an integer, scaled by the same power of ten
  const decimals = [min, max, ...divisors].map(signedDecimal);
  const exponent = Math.min(...decimals.map(([, exponent]) => exponent));
  const [low, high, ...scaledDivisors] = decimals.map(([digits, numberExponent]) => digits * 10n ** BigInt(numberExponent - exponent));
  const step = scaledDivisors.reduce(leastCommonMultiple);

  // The least multiple the minimum allows
  let least = floorDivide(low, step) * step;
  if (least < low || (least === low && limits.exclusiveMin)) {
    least += step;
  }
  return least < high || (least === high && !limits.exclusiveMax);
};

/**
 * The first integer that's a multiple of a number above 0, as the decimal
 * it's written as. The integers that are multiples of the number are the
 * multiples of this one.
 *
 * @type (number: number) => bigint
 */
export const leastIntegerMultiple = (number) => {
  const [digits, exponent] = decimal(number);
  return exponent >= 0
    ? digits * 10n ** BigInt(exponent)
    : digits / greatestCommonDivisor(digits, 10n ** BigInt(-exponent));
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

/** @type (number: number) => [bigint, number] */
const signedDecimal = (number) => {
  const [digits, exponent] = decimal(number);
  return [number < 0 ? -digits : digits, exponent];
};

/** @type (a: bigint, b: bigint) => bigint */
const leastCommonMultiple = (a, b) => a / greatestCommonDivisor(a, b) * b;

/** @type (a: bigint, b: bigint) => bigint */
const greatestCommonDivisor = (a, b) => b === 0n ? a : greatestCommonDivisor(b, a % b);

/** @type (a: bigint, b: bigint) => bigint */
const floorDivide = (a, b) => {
  const quotient = a / b;
  return quotient * b > a ? quotient - 1n : quotient;
};

/** @type (a: RangeLimits, b: RangeLimits) => boolean */
const isAbove = (a, b) => {
  return a.min !== undefined && b.max !== undefined
    && (a.min > b.max || (a.min === b.max && (a.exclusiveMin === true || b.exclusiveMax === true)));
};
