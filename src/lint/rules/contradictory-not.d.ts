import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A `not` that rejects everything the keywords it applies with allow, so
 * nothing is valid.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/contradictory-not/
 */
declare const contradictoryNot: Plugin<JsonSchemaDocumentNode, void>;
export default contradictoryNot;
