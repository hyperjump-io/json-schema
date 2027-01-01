import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `$vocabulary` in a subschema, in 2019-09 and 2020-12. An embedded schema
 * with an `$id` isn't a subschema.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/misplaced-vocabulary/
 */
declare const misplacedVocabulary: Plugin<JsonSchemaDocumentNode, void>;
export default misplacedVocabulary;
