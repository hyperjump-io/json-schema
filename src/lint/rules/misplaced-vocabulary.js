import { lintRule } from "../lint-rule.js";
import { visitKeywords } from "../utilities.js";

/**
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 */

const vocabularyUri = "https://json-schema.org/keyword/vocabulary";

/**
 * `$vocabulary` belongs at the root of a meta-schema. That's allowed to be
 * an embedded resource, like a meta-schema in a bundle, even though the
 * resolver only defines a dialect at the document's root. A schema
 * resource's root has an empty fragment.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const misplacedVocabulary = lintRule({ origin: "json-schema-lint:misplaced-vocabulary", url: "https://hyperjump.io/json-schema/linting/rules/misplaced-vocabulary/" }, (tree, file) => {
  visitKeywords(tree, vocabularyUri, (keywordNode, schemaNode) => {
    if (!schemaNode.location.endsWith("#")) {
      file.message(`'${keywordNode.children[0].value}' is only allowed at the root of a schema resource. It's ignored.`, { ancestors: [keywordNode] });
    }
  });
});

export default misplacedVocabulary;
