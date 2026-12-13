import { keywordDefinitionUri } from "../../keywords/unknown.js";
import { constOrEnumKeywords } from "../const-or-enum-keywords.js";
import { documentForLint } from "../document.js";
import { lintRule } from "../lint-rule.js";

/**
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 */

const unknownUri = "https://json-schema.org/keyword/unknown";

/** @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void> */
const keywordImpliedByConstOrEnum = lintRule({ origin: "json-schema-lint:keyword-implied-by-const-or-enum", url: "https://hyperjump.io/json-schema/linting/rules/keyword-implied-by-const-or-enum/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  for (const { valuesNode, isConst, keywordNode, isType, results, marksAreRead } of constOrEnumKeywords(document)) {
    // `type` is type-implied-by-const-or-enum's, so a user whose tools need
    // `type` can turn that rule off without losing the rest
    if (isType) {
      continue;
    }

    // An unknown keyword is `unknown-keyword`'s, so its `ignore` option works
    if (keywordDefinitionUri(keywordNode.keywordUri) === unknownUri) {
      continue;
    }

    // A keyword that annotates a value, or marks something in it that might
    // be read, has an effect even if it allows every value
    const noEffect = results.every(([, { valid, annotates, marks }]) => valid === true && !annotates && !(marks && marksAreRead));
    if (results.length === 0 || !noEffect) {
      continue;
    }

    const name = keywordNode.children[0].value;
    const valuesName = valuesNode.children[0].value;
    const values = isConst ? `the '${valuesName}' value` : `every value in '${valuesName}'`;
    file.message(`'${name}' has no effect, because it allows ${values}`, { place: keywordNode.position });
  }
});

export default keywordImpliedByConstOrEnum;
