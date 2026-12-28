import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

export type UnknownKeywordOptions = {
  /** Names of unknown keywords that aren't reported, like `"markdownDescription"` */
  ignore?: string[];
};

/**
 * A property of a schema that isn't a keyword in its dialect, which is
 * usually a misspelling.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/unknown-keyword/
 */
declare const unknownKeywordRule: Plugin<JsonSchemaDocumentNode, UnknownKeywordOptions | void>;
export default unknownKeywordRule;
