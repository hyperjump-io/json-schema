import type { Plugin } from "unified-lint-rule";
import type { JsonDocumentNode } from "@hyperjump/browser";

/**
 * A string of an instance that isn't in the `contentEncoding` a schema it
 * passes gives it, like base64, or isn't JSON or a JSON Web Token when its
 * `contentMediaType` says it is. `contentSchema` isn't checked. A rule for instances.
 *
 * @see https://hyperjump.io/json-schema/linting/rules/invalid-content/
 */
declare const invalidContent: Plugin<JsonDocumentNode, void>;
export default invalidContent;
