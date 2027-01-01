import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

export type UnportablePatternOptions = {
  /**
   * Whether syntax that every engine has, but that can match differently,
   * like `\d`, is reported too. It's `false` by default.
   */
  reportDifferences?: boolean;
};

/**
 * A regular expression that some engines don't support.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/unportable-pattern/
 */
declare const unportablePattern: Plugin<JsonSchemaDocumentNode, UnportablePatternOptions | void>;
export default unportablePattern;
