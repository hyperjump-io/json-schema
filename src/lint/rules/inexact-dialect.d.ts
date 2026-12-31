import type { Plugin } from "unified-lint-rule";
import type { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts";

/**
 * A `$schema` with a fragment that isn't empty, one that isn't normalized,
 * like `HTTP://json-schema.org/…`, or one that doesn't match the URI its
 * dialect's meta-schema uses: with the empty fragment for draft-04 through
 * draft-07 (`http://json-schema.org/draft-07/schema#`), and without it for
 * 2019-09 and later.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/inexact-dialect/
 */
declare const inexactDialect: Plugin<JsonSchemaDocumentNode, void>;
export default inexactDialect;
