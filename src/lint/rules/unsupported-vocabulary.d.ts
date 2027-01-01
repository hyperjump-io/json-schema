import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A vocabulary a meta-schema requires that isn't in the config, in 2019-09
 * and 2020-12. A schema can't use the dialect the meta-schema defines.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/unsupported-vocabulary/
 */
declare const unsupportedVocabulary: Plugin<JsonSchemaDocumentNode, void>;
export default unsupportedVocabulary;
