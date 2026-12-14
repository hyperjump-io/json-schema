import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * An embedded schema resource whose `$schema` names a different dialect from
 * the 2019-09 schema it's in.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/embedded-dialect-change/
 */
declare const embeddedDialectChange: Plugin<JsonSchemaDocumentNode, void>;
export default embeddedDialectChange;
