/**
 * Freeze a value and every plain object and array in it, so a definition
 * that everyone shares, like a built-in dialect, can't be changed for
 * everyone by one of them. Functions and other objects, like a `RegExp`,
 * aren't frozen.
 *
 * @type <T>(value: T) => T
 */
export const deepFreeze = (value) => {
  if (isPlain(value) && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(/** @type object */ (value))) {
      deepFreeze(child);
    }
  }
  return value;
};

/** @type (value: unknown) => boolean */
const isPlain = (value) => {
  if (Array.isArray(value)) {
    return true;
  } else if (typeof value !== "object" || value === null) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};
