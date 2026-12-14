import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A `oneOf` whose schemas can't match the same value, like schemas with
 * different `type`s or different `const`s for a required property.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/exclusive-one-of-schemas/
 */
declare const exclusiveOneOfSchemas: Plugin<JsonSchemaDocumentNode, void>;
export default exclusiveOneOfSchemas;
