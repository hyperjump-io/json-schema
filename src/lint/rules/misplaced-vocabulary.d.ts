import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `$vocabulary` anywhere but the document's root, in 2019-09 and 2020-12.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/misplaced-vocabulary/
 */
declare const misplacedVocabulary: Plugin<JsonSchemaDocumentNode, void>;
export default misplacedVocabulary;
