import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A schema that applies itself to the same value, directly or through
 * other schemas, like `{ "$ref": "#" }` or two definitions that are each a
 * reference to the other. Validating a value against it never ends, so a
 * schema that always does it can't be compiled.
 *
 * A schema that applies itself to a property or an item, like a tree whose
 * children are trees, isn't reported. That ends when the value does.
 *
 * It's also reported when only some values lead to it, like a reference
 * back to the schema in `then` or in `anyOf` after another schema. What
 * `$dynamicRef` applies isn't followed.
 *
 * It needs the schema to be resolved first (`jsonSchemaResolve`), and
 * otherwise does nothing. It has no options.
 */
declare const schemaAppliesItself: Plugin<JsonSchemaDocumentNode, void>;
export default schemaAppliesItself;
