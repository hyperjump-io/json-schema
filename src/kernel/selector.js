import { patternRegExp } from "../keywords/utilities.js";

/**
 * @import { Selector } from "./kernel.d.ts"
 */

/** @type (select: Selector) => (name: string) => boolean */
export const selector = (select) => {
  if ("pattern" in select) {
    const regExp = patternRegExp(select.pattern);
    return (name) => regExp.test(name);
  } else if ("except" in select) {
    const names = new Set(select.except.names);
    const regExps = select.except.patterns.map(patternRegExp);
    return (name) => !names.has(name) && !regExps.some((regExp) => regExp.test(name));
  }

  return () => true;
};
