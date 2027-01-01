/**
 * What a pattern uses that isn't the same in every regular expression
 * engine, each once, in the order they're in the pattern
 *
 * - `unsupported`: what some common engine doesn't have, or where it means
 *   something else
 * - `different`: what every engine has, but can match differently, like `\d`,
 *   which matches every script's digits in some
 *
 * What each engine supports is in `design/components/lint/patterns.md`. The
 * pattern has to be valid with the `u` flag, so this only recognizes syntax.
 * It doesn't check it.
 *
 * @type (pattern: string) => { unsupported: string[]; different: string[] }
 */
export const patternSyntax = (pattern) => {
  /** @type Set<string> */
  const unsupported = new Set();
  /** @type Set<string> */
  const different = new Set();

  let inClass = false;
  for (const [token] of pattern.matchAll(tokens)) {
    const escaped = token.startsWith("\\") ? token[1] : undefined;
    if (escaped !== undefined) {
      if (escaped === "b" && inClass) {
        unsupported.add("'\\b' in a character class");
      } else if (differentEscapes.has(escaped)) {
        different.add(`'${token}'`);
      } else if (escaped >= "1" && escaped <= "9") {
        unsupported.add("a backreference");
      } else if (Object.hasOwn(unsupportedEscapes, escaped)) {
        unsupported.add(unsupportedEscapes[escaped]);
      }
    } else if (inClass) {
      if (token === "]") {
        inClass = false;
      } else if (token.startsWith("[")) {
        unsupported.add("an unescaped '[' in a character class");
        // `[` and `[^` aren't the start of another class here, so the `]`
        // is the end of this one
        inClass = !token.endsWith("]");
      } else if (setOperators.has(token)) {
        unsupported.add(`'${token}' in a character class`);
      }
    } else if (token === "[]" || token === "[^]") {
      unsupported.add("an empty character class");
    } else if (token.startsWith("[")) {
      inClass = true;
    } else if (token === ".") {
      different.add("'.'");
    } else if (Object.hasOwn(unsupportedGroups, token)) {
      unsupported.add(unsupportedGroups[token]);
    } else if (token.startsWith("{") && (token.match(/\d+/g) ?? []).some((count) => Number(count) > 1000)) {
      unsupported.add("more than 1,000 repetitions");
    }
  }

  return { unsupported: [...unsupported], different: [...different] };
};

// An escape, the start of a group that isn't only `(`, an empty character
// class or the start of one, a set operator, a repetition, or a character
const tokens = /\\(?:[pPu]\{[^}]*\}|.)|\(\?(?:<?[=!]|<)|\[\^?\]?|&&|--|~~|\{\d+(?:,\d*)?\}|./gsu;

const setOperators = new Set(["&&", "--", "~~"]);

const differentEscapes = new Set(["d", "D", "w", "W", "s", "S", "b", "B", "v"]);

/** @type Record<string, string> */
const unsupportedEscapes = {
  k: "a backreference",
  p: "a Unicode property",
  P: "a Unicode property",
  u: "a Unicode escape",
  c: "a control character escape",
  0: "'\\0'"
};

/** @type Record<string, string> */
const unsupportedGroups = {
  "(?=": "a lookahead",
  "(?!": "a lookahead",
  "(?<=": "a lookbehind",
  "(?<!": "a lookbehind",
  "(?<": "a named group"
};
