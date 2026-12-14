import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * An item that's equal to one before it, in an array the specs say must be
 * unique: `required`, `type`, `dependentRequired`, `dependencies`,
 * `requireAllExcept`, and `enum` in draft-04.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/duplicate-array-items/
 */
declare const duplicateArrayItems: Plugin<JsonSchemaDocumentNode, void>;
export default duplicateArrayItems;
