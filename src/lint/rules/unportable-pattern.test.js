import { describe, test, expect } from "vitest";
import { jsonSchemaConfig } from "../../json-schema.js";
import { SchemaRegistry } from "../../registry/schema-registry.js";
import { lint } from "../../operations/lint.js";
import { v1Dialect, v1DialectUri } from "../../dialects/v1/index.js";
import { draft04Dialect } from "../../dialects/draft-04/index.js";
import { draft07Dialect } from "../../dialects/draft-07/index.js";
import { draft202012Dialect } from "../../dialects/draft-2020-12/index.js";
import unportablePattern from "./unportable-pattern.js";

/**
 * @import { Json } from "@hyperjump/browser"
 * @import { UnportablePatternOptions } from "./unportable-pattern.d.ts"
 */

const draft04 = "http://json-schema.org/draft-04/schema#";
const draft07 = "http://json-schema.org/draft-07/schema#";
const draft202012 = "https://json-schema.org/draft/2020-12/schema";

const config = jsonSchemaConfig({ dialects: [v1Dialect, draft04Dialect, draft07Dialect, draft202012Dialect], allowRetrieval: [] });

/** @type (schema: Record<string, Json>, options?: UnportablePatternOptions) => Promise<string[]> */
const reasons = async (schema, options) => {
  const messages = await lint(config, { $schema: v1DialectUri, ...schema }, { plugins: [[unportablePattern, ["warn", options]]] });
  return messages.map(({ message }) => message);
};

/** @type (what: string) => string */
const unsupported = (what) => `'pattern' uses ${what}, which some regular expression engines don't support`;

/** @type (what: string) => string */
const different = (what) => `'pattern' uses ${what}, which can match differently in some regular expression engines`;

const flag = "is only valid without the 'u' flag, which some regular expression engines need";

describe("unportable-pattern", () => {
  test.each([
    ["(?=a)a", "a lookahead"],
    ["(?!a)b", "a lookahead"],
    ["(?<=a)b", "a lookbehind"],
    ["(?<!a)b", "a lookbehind"],
    ["(a)\\1", "a backreference"],
    ["(?<year>a)", "a named group"],
    ["(?<year>a)\\k<year>", "a named group and a backreference"],
    ["\\p{L}", "a Unicode property"],
    ["[^\\P{Lu}]", "a Unicode property"],
    ["\\u00e9", "a Unicode escape"],
    ["[\\u{1F600}]", "a Unicode escape"],
    ["\\u{2000}", "a Unicode escape"],
    ["\\cJ", "a control character escape"],
    ["\\0", "'\\0'"],
    ["[\\b]", "'\\b' in a character class"],
    ["[[]", "an unescaped '[' in a character class"],
    ["[a[^](?=a)", "an unescaped '[' in a character class and a lookahead"],
    ["[a[](?=a)", "an unescaped '[' in a character class and a lookahead"],
    ["[a&&b]", "'&&' in a character class"],
    ["[+--]", "'--' in a character class"],
    ["[a~~b]", "'~~' in a character class"],
    ["a[]", "an empty character class"],
    ["[^]", "an empty character class"],
    ["a{1001}", "more than 1,000 repetitions"],
    ["a{1,2000}?", "more than 1,000 repetitions"],
    ["(?=a)(?!b)(a)\\1[[]", "a lookahead, a backreference, and an unescaped '[' in a character class"]
  ])("%s", async (pattern, what) => {
    expect(await reasons({ pattern })).to.eql([unsupported(what)]);
  });

  test.each([
    "^[a-z][^a-z]*$",
    "^(?:a|b)+?c{2,1000}$",
    "^\\(\\?=a\\)$",
    "[(?=a]",
    "\\[\\[\\]",
    "[\\[\\]]",
    "a&&b--c~~d",
    "\\{2000\\}",
    "\\\\p\\\\1",
    "[\\-\\/.]\\x41\\n\\t",
    "é😀",
    "^\\d\\w\\s\\b.\\v$"
  ])("not %s", async (pattern) => {
    expect(await reasons({ pattern })).to.eql([]);
  });

  describe("reportDifferences", () => {
    const options = { reportDifferences: true };

    test.each([
      ["\\d+\\D", "'\\d' and '\\D'"],
      ["[\\w]\\W\\w", "'\\w' and '\\W'"],
      ["\\s\\S", "'\\s' and '\\S'"],
      ["\\ba\\B", "'\\b' and '\\B'"],
      ["\\v", "'\\v'"],
      ["a.b", "'.'"]
    ])("%s", async (pattern, what) => {
      expect(await reasons({ pattern }, options)).to.eql([different(what)]);
    });

    test("not what the specification recommends, or a '.' that isn't any character", async () => {
      expect(await reasons({ pattern: "^[0-9.]+\\.(a|b)$" }, options)).to.eql([]);
    });

    test("is separate from what isn't supported", async () => {
      expect(await reasons({ pattern: "(?=a)\\d" }, options)).to.eql([unsupported("a lookahead"), different("'\\d'")]);
    });

    test("is off when it's false", async () => {
      expect(await reasons({ pattern: "\\d" }, { reportDifferences: false })).to.eql([]);
    });
  });

  test("patternProperties", async () => {
    expect(await reasons({ patternProperties: { "^(?!x-)": true, "^x-": true, "\\p{L}": true } })).to.eql([
      "This pattern uses a lookahead, which some regular expression engines don't support",
      "This pattern uses a Unicode property, which some regular expression engines don't support"
    ]);
  });

  test("the message's place", async () => {
    const json = `{ "$schema": "${v1DialectUri}", "pattern": "(?=a)", "patternProperties": { "(?!b)": true } }`;
    const registry = new SchemaRegistry([{ schema: json, retrievalUri: "https://example.com/schema" }]);
    const messages = await lint(config, "https://example.com/schema", { registry, plugins: [unportablePattern] });
    expect(messages.map(({ place }) => place && "start" in place && json.slice(place.start.offset, place.end.offset))).to.eql([`"(?=a)"`, `"(?!b)"`]);
  });

  test("a pattern that's only valid without the u flag, where that's allowed", async () => {
    for (const $schema of [draft04, draft07, draft202012]) {
      expect(await reasons({ $schema, pattern: "\\&(?=a)" })).to.eql([`'pattern' ${flag}`]);
      expect(await reasons({ $schema, patternProperties: { "\\%": {} } })).to.eql([`This pattern ${flag}`]);
      expect(await reasons({ $schema, pattern: "(?=a)" })).to.eql([unsupported("a lookahead")]);
    }
  });

  test("not a property named pattern, or a value that isn't a schema", async () => {
    expect(await reasons({ properties: { pattern: { const: { pattern: "(?=a)" } } }, default: { pattern: "(?=a)" } })).to.eql([]);
  });
});
