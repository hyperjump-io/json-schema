/**
 * A test of whether a value is a multiple of `divisor`, as the decimals
 * they're written as. Floating point can't represent most decimals, so
 * dividing them is inexact. Instead, both are scaled by a power of ten to
 * integers, with as many decimal places as `divisor` has, and the integers
 * are divided. A multiple can't have more decimal places than `divisor`.
 * Scaling multiplies by a power of ten, which is exact up to 1e22, and
 * rounds. Below 2^50, the multiplication is off by much less than 0.5, so
 * rounding gives the right integer. Otherwise, the shortest decimals are
 * compared as `BigInt`s. The divisor's scale is found once, so evaluators
 * make the test when they're compiled.
 *
 * @type (divisor: number) => (value: number) => boolean
 */
export const multipleOf = (divisor) => {
  let scale = 1;
  while (Math.round(divisor * scale) / scale !== divisor) {
    if (scale === 1e22) {
      return (value) => decimalIsMultipleOf(value, divisor);
    }
    scale *= 10;
  }

  const scaledDivisor = Math.round(divisor * scale);
  if (scaledDivisor >= 2 ** 50) {
    return (value) => decimalIsMultipleOf(value, divisor);
  }

  return (value) => {
    const scaledValue = Math.round(value * scale);
    if (Math.abs(scaledValue) >= 2 ** 50) {
      return decimalIsMultipleOf(value, divisor);
    }
    return scaledValue / scale === value && scaledValue % scaledDivisor === 0;
  };
};

/** @type (value: number, divisor: number) => boolean */
const decimalIsMultipleOf = (value, divisor) => {
  const [valueDigits, valueExponent] = decimal(value);
  const [divisorDigits, divisorExponent] = decimal(divisor);
  const exponent = Math.min(valueExponent, divisorExponent);
  return valueDigits * 10n ** BigInt(valueExponent - exponent)
    % (divisorDigits * 10n ** BigInt(divisorExponent - exponent)) === 0n;
};

/**
 * The digits and exponent of a number's shortest decimal, without its sign.
 * `1.25e-7` is `[125n, -9]`.
 *
 * @type (number: number) => [bigint, number]
 */
export const decimal = (number) => {
  const [mantissa, exponent = "0"] = String(Math.abs(number)).split("e");
  const [whole, fraction = ""] = mantissa.split(".");
  return [BigInt(whole + fraction), Number(exponent) - fraction.length];
};
