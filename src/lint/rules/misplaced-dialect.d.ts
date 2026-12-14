import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * `$schema` where the dialect of the schema it's in doesn't allow it.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/misplaced-dialect/
 */
declare const misplacedDialect: Plugin<JsonSchemaDocumentNode, void>;
export default misplacedDialect;
