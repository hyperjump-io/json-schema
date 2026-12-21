import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `definitions` in a dialect where the keyword for definitions is `$defs`
 * (2019-09 and 2020-12), or `$defs` where it's `definitions` (draft-04
 * through draft-07).
 *
 * @see https://hyperjump.io/json-schema/linting/rules/misnamed-definitions/
 */
declare const misnamedDefinitions: Plugin<JsonSchemaDocumentNode, void>;
export default misnamedDefinitions;
