import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A property that no valid object can have, because an object with it needs
 * more properties than `maxProperties` allows, though objects without it are
 * valid.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/impossible-property/
 */
declare const impossibleProperty: Plugin<JsonSchemaDocumentNode, void>;
export default impossibleProperty;
