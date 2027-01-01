import { isRegex } from "@hyperjump/json-schema-formats";
import { lintRule } from "../lint-rule.js";
import { list } from "../list.js";
import { patternSyntax } from "../pattern-syntax.js";
import { visitKeywords } from "../utilities.js";

/**
 * @import { Node } from "unist"
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 * @import { UnportablePatternOptions } from "./unportable-pattern.d.ts"
 */

const patternUris = [
  "https://json-schema.org/keyword/pattern",
  "https://json-schema.org/keyword/draft-2020-12/pattern"
];

const patternPropertiesUris = [
  "https://json-schema.org/keyword/patternProperties",
  "https://json-schema.org/keyword/draft-2020-12/patternProperties"
];

/** @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, UnportablePatternOptions | void> */
const unportablePattern = lintRule({ origin: "json-schema-lint:unportable-pattern", url: "https://hyperjump.io/json-schema/linting/rules/unportable-pattern/" }, (tree, file, options) => {
  /** @type (pattern: string, what: string, ancestors: Node[]) => void */
  const check = (pattern, what, ancestors) => {
    // What's in it can mean something else without the flag, so it's only
    // checked once the pattern is valid with it
    if (!isRegex(pattern)) {
      file.message(`${what} is only valid without the 'u' flag, which some regular expression engines need`, { ancestors });
      return;
    }

    const { unsupported, different } = patternSyntax(pattern);
    if (unsupported.length > 0) {
      file.message(`${what} uses ${list(unsupported)}, which some regular expression engines don't support`, { ancestors });
    }
    if (options?.reportDifferences && different.length > 0) {
      file.message(`${what} uses ${list(different)}, which can match differently in some regular expression engines`, { ancestors });
    }
  };

  for (const uri of patternUris) {
    visitKeywords(tree, uri, (keywordNode) => {
      const [nameNode, valueNode] = keywordNode.children;
      if (valueNode.jsonType === "string") {
        check(valueNode.value, `'${nameNode.value}'`, [valueNode]);
      }
    });
  }

  for (const uri of patternPropertiesUris) {
    visitKeywords(tree, uri, (keywordNode) => {
      const valueNode = keywordNode.children[1];
      if (valueNode.jsonType === "object") {
        for (const property of valueNode.children) {
          const nameNode = property.children[0];
          check(nameNode.value, "This pattern", [property, nameNode]);
        }
      }
    });
  }
});

export default unportablePattern;
