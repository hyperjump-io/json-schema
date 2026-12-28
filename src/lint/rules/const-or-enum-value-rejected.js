import { isErrorNode } from "../../keywords/checks.js";
import { operationsOf } from "../analysis.js";
import { namesOf, second } from "../bounds.js";
import { constOrEnumKeywords, valuesOf } from "../const-or-enum-keywords.js";
import { documentForLint } from "../document.js";
import { evaluatorForLint } from "../evaluate.js";
import { keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";
import { list } from "../list.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaNode, JsonSchemaTolerantNode } from "../../schema/schema-ast.d.ts"
 * @import { LintDocument } from "../document.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
 * @import { MustPass } from "../in-place.js"
 */

/** @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void> */
const constOrEnumValueRejected = lintRule({ origin: "json-schema-lint:const-or-enum-value-rejected", url: "https://hyperjump.io/json-schema/linting/rules/const-or-enum-value-rejected/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  // The keywords that reject each value, so each value is reported once.
  // A value a keyword might reject isn't reported.
  /** @type Map<JsonSchemaTolerantNode, { isConst: boolean; valuesName: string; names: string[] }> */
  const rejected = new Map();
  for (const { valuesNode, isConst, keywordNode, isType, results } of constOrEnumKeywords(document)) {
    // A value `type` doesn't allow is const-or-enum-value-for-disallowed-type's
    if (isType) {
      continue;
    }

    for (const [valueNode, { valid }] of results) {
      if (valid === false) {
        const entry = rejected.get(valueNode) ?? { isConst, valuesName: valuesNode.children[0].value, names: [] };
        entry.names.push(`'${keywordNode.children[0].value}'`);
        rejected.set(valueNode, entry);
      }
    }
  }

  for (const [valueNode, { isConst, valuesName, names }] of rejected) {
    const keywords = list(names);
    const verb = names.length === 1 ? "rejects" : "reject";
    if (isConst) {
      file.message(`${keywords} ${verb} the '${valuesName}' value, so nothing is valid`, { ancestors: [valueNode] });
    } else {
      file.message(`${keywords} ${verb} this value, so it's never valid`, { ancestors: [valueNode] });
    }
  }

  for (const { values, rejecting } of rejectedInPlace(document)) {
    const keywords = list([...new Set(rejecting.map(nameInPlace))]);
    const verb = rejecting.length === 1 ? "rejects" : "reject";
    const what = values.isConst ? "the value of" : "every value of";
    const node = [values.entry, ...rejecting].map(({ keyword, applying }) => applying ?? keyword.keywordNode).reduce(second);
    file.message(`${keywords} ${verb} ${what} ${nameInPlace(values.entry)}, so nothing is valid`, { ancestors: [node] });
  }
});

export default constOrEnumValueRejected;

/**
 * The first `const` or `enum` of each schema that's in a schema it applies
 * that has to pass (`keywordsThatMustPass`), and whose every value is
 * rejected by keywords that have to pass too but aren't in that applied
 * schema. An `enum` with only some values rejected isn't included, because
 * the applied schema can be used elsewhere, where they're valid. A schema
 * with its own `const` or `enum` isn't, because its values are evaluated
 * against the keywords that apply schemas.
 *
 * @type (document: LintDocument) => { values: { entry: MustPass; isConst: boolean }; rejecting: MustPass[] }[]
 */
const rejectedInPlace = (document) => {
  /** @type Map<string, LoweredKeyword[]> */
  const schemas = new Map([...document.schemas].map(([schemaNode, keywords]) => [schemaNode.location, keywords]));
  /** @type Map<string, JsonSchemaNode> */
  const schemaNodes = new Map([...document.schemas.keys()].map((schemaNode) => [schemaNode.location, schemaNode]));
  const evaluator = evaluatorForLint(document);

  /** @type (entry: MustPass, valueNode: JsonSchemaTolerantNode) => boolean */
  const rejects = ({ keyword, schema }, valueNode) => {
    const schemaNode = /** @type JsonSchemaNode */ (schemaNodes.get(schema));
    return evaluator.keywords(schemaNode, valueNode).find(([evaluated]) => evaluated === keyword)?.[1].valid === false;
  };

  const result = [];
  for (const [schemaNode, keywords] of document.schemas) {
    if (keywords.some((keyword) => valuesOf(keyword) !== undefined)) {
      continue;
    }

    // The keywords of a schema that's followed are there themselves, so the
    // one that applies it would only say again what they do
    const mustPass = keywordsThatMustPass(schemaNode, keywords, schemas);
    const asserting = mustPass.filter(({ keyword }) => {
      return !operationsOf(keyword.group.expression).some((operation) => operation.op === "apply" && schemas.has(operation.schema));
    });

    for (const entry of mustPass) {
      const values = valuesOf(entry.keyword);
      const others = values === undefined ? [] : asserting.filter(({ via }) => via !== entry.via);
      const valueNodes = values?.valueNodes.filter((valueNode) => !isErrorNode(valueNode)) ?? [];
      if (values === undefined || others.length === 0 || valueNodes.length === 0) {
        continue;
      }

      /** @type Set<MustPass> */
      const rejecting = new Set();
      const allRejected = valueNodes.every((valueNode) => {
        const found = others.filter((other) => rejects(other, valueNode));
        found.forEach((other) => rejecting.add(other));
        return found.length > 0;
      });
      if (allRejected) {
        result.push({ values: { entry, isConst: values.isConst }, rejecting: [...rejecting] });
        break;
      }
    }
  }
  return result;
};

/**
 * A keyword's name and the keyword that applies the schema it's in, like
 * "'minLength' in 'allOf'"
 *
 * @type (entry: MustPass) => string
 */
const nameInPlace = ({ keyword, applying }) => {
  return `${namesOf([keyword.keywordNode])}${applying === undefined ? "" : ` in ${namesOf([applying])}`}`;
};
