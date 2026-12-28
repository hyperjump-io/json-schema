import { isErrorNode } from "../../keywords/checks.js";
import { operationsOf, typeIsOf } from "../analysis.js";
import { nameInPlace, second } from "../bounds.js";
import { constOrEnumKeywords, valuesOf } from "../const-or-enum-keywords.js";
import { documentForLint } from "../document.js";
import { evaluatorForLint } from "../evaluate.js";
import { branchesInPlace, keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";
import { list } from "../list.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode, JsonSchemaTolerantNode } from "../../schema/schema-ast.d.ts"
 * @import { TypeName } from "../../kernel/kernel.d.ts"
 * @import { LintDocument } from "../document.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
 * @import { Branch, MustPass } from "../in-place.js"
 */

/** @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void> */
const impossibleValue = lintRule({ origin: "json-schema-lint:impossible-value", url: "https://hyperjump.io/json-schema/linting/rules/impossible-value/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  // The types each `typeIs` allows, to say why a value isn't allowed
  /** @type Map<JsonSchemaKeywordNode, Set<TypeName>> */
  const typesOf = new Map();
  for (const keywords of document.schemas.values()) {
    for (const { keywordNode, types } of typeIsOf(keywords)?.keywords ?? []) {
      typesOf.set(keywordNode, types);
    }
  }

  // The keywords that reject each value, so each value is reported once.
  // A value a keyword might reject isn't reported.
  /** @type Map<JsonSchemaTolerantNode, { isConst: boolean; valuesName: string; rejecting: JsonSchemaKeywordNode[] }> */
  const rejected = new Map();
  for (const { valuesNode, isConst, keywordNode, results } of constOrEnumKeywords(document)) {
    for (const [valueNode, { valid }] of results) {
      if (valid === false) {
        const entry = rejected.get(valueNode) ?? { isConst, valuesName: valuesNode.children[0].value, rejecting: [] };
        entry.rejecting.push(keywordNode);
        rejected.set(valueNode, entry);
      }
    }
  }

  for (const [valueNode, { isConst, valuesName, rejecting }] of rejected) {
    const names = rejecting.map((keywordNode) => `'${keywordNode.children[0].value}'`);
    const result = isConst ? "nothing is valid" : "it's never valid";
    // If it's only because of its type, the message says what its type is
    const types = rejecting.length === 1 ? typesOf.get(rejecting[0]) : undefined;
    if (types === undefined) {
      const verb = names.length === 1 ? "rejects" : "reject";
      file.message(`${list(names)} ${verb} ${isConst ? `the '${valuesName}' value` : "this value"}, so ${result}`, { ancestors: [valueNode] });
    } else {
      const value = isConst ? `The '${valuesName}' value` : "This value";
      file.message(`${value} is ${describeType(types, valueNode)}, which ${names[0]} doesn't allow, so ${result}`, { ancestors: [valueNode] });
    }
  }

  for (const { values, rejecting, branch } of rejectedInPlace(document)) {
    const keywords = list([...new Set(rejecting.map(nameInPlace))]);
    const verb = rejecting.length === 1 ? "rejects" : "reject";
    const what = values.isConst ? "the value of" : "every value of";
    const result = branch === undefined ? "nothing is valid" : `${branch.name} never matches`;
    const node = branch?.node
      ?? [values.entry, ...rejecting].map(({ keyword, applying }) => applying ?? keyword.keywordNode).reduce(second);
    file.message(`${keywords} ${verb} ${what} ${nameInPlace(values.entry)}, so ${result}`, { ancestors: [node] });
  }
});

export default impossibleValue;

/** @type Record<string, string> */
const typeDescriptions = {
  null: "null",
  boolean: "a boolean",
  number: "a number",
  string: "a string",
  array: "an array",
  object: "an object"
};

/**
 * What a value's type is. It says a number isn't an integer if `type`
 * allows integers, since that's why it isn't allowed.
 *
 * @type (types: Set<TypeName>, valueNode: JsonSchemaTolerantNode) => string
 */
const describeType = (types, valueNode) => {
  const jsonType = /** @type string */ (/** @type any */ (valueNode).jsonType);
  return jsonType === "number" && types.has("integer") ? "a number that isn't an integer" : typeDescriptions[jsonType];
};

/** @typedef {{ values: Values; rejecting: MustPass[]; branch?: Branch }} Rejected */

/** @typedef {{ entry: MustPass; isConst: boolean; valueNodes: JsonSchemaTolerantNode[] }} Values */

/**
 * The `const`s and `enum`s whose every value is rejected by other keywords
 * that have to pass (`keywordsThatMustPass`) and aren't from the same
 * applied schema:
 *
 * - The first one of each schema that's in a schema it applies. A schema
 *   with its own isn't included, because its values are evaluated against
 *   the keywords that apply schemas.
 * - The first one for each branch, like one of `anyOf`, that's in it and
 *   rejected by what's around it, or the other way around. If one side does
 *   both, or no branch matches, that's what's reported.
 *
 * An `enum` with only some values rejected isn't included, because the
 * applied schema can be used elsewhere, where they're valid.
 *
 * @type (document: LintDocument) => Rejected[]
 */
const rejectedInPlace = (document) => {
  /** @type Map<string, LoweredKeyword[]> */
  const schemas = new Map([...document.schemas].map(([schemaNode, keywords]) => [schemaNode.location, keywords]));
  /** @type Map<string, JsonSchemaNode> */
  const schemaNodes = new Map([...document.schemas.keys()].map((schemaNode) => [schemaNode.location, schemaNode]));
  const evaluator = evaluatorForLint(document);

  /** @type (entry: MustPass, valueNode: JsonSchemaTolerantNode) => boolean */
  const rejects = ({ keyword, schema }, valueNode) => {
    return evaluator.keyword(/** @type JsonSchemaNode */ (schemaNodes.get(schema)), keyword, valueNode).valid === false;
  };

  // The keywords that together reject every value, if they do
  /** @type (values: Values, others: MustPass[]) => MustPass[] | undefined */
  const rejectingAll = ({ entry, valueNodes }, others) => {
    /** @type Set<MustPass> */
    const rejecting = new Set();
    const allRejected = valueNodes.every((valueNode) => {
      const found = others.filter((other) => other !== entry && rejects(other, valueNode));
      found.forEach((other) => rejecting.add(other));
      return found.length > 0;
    });
    return allRejected ? [...rejecting] : undefined;
  };

  // The keywords of a schema that's followed are there themselves, so the
  // one that applies it would only say again what they do
  /** @type (mustPass: MustPass[]) => MustPass[] */
  const assertingIn = (mustPass) => mustPass.filter(({ keyword }) => {
    return !operationsOf(keyword.group.expression).some((operation) => operation.op === "apply" && schemas.has(operation.schema));
  });

  /** @type Rejected[] */
  const result = [];
  for (const [schemaNode, keywords] of document.schemas) {
    const mustPass = keywordsThatMustPass(schemaNode, keywords, schemas);
    const asserting = assertingIn(mustPass);
    const allValues = valuesIn(mustPass);

    if (allValues.every(({ entry }) => entry.via !== undefined)) {
      for (const values of allValues) {
        const rejecting = rejectingAll(values, asserting.filter(({ via }) => via !== values.entry.via));
        if (rejecting !== undefined) {
          result.push({ values, rejecting });
          break;
        }
      }
    }

    const branches = branchesInPlace(mustPass, schemaNodes, schemas);
    if (branches.length === 0 || allValues.some((values) => rejectingAll(values, asserting) !== undefined)) {
      continue;
    }

    for (const branch of branches) {
      const inBranch = valuesIn(branch.mustPass);
      if (inBranch.length === 0 && allValues.length === 0) {
        continue;
      }

      const assertingInBranch = assertingIn(branch.mustPass);
      if (inBranch.some((values) => rejectingAll(values, assertingInBranch) !== undefined)) {
        continue;
      }

      const around = asserting.filter(({ keyword }) => keyword !== branch.keyword);
      const isSameApplied = (/** @type MustPass */ { via }) => branch.via !== undefined && via === branch.via;
      for (const values of [...inBranch, ...allValues]) {
        const others = values.entry.branch === undefined ? assertingInBranch : around;
        const rejecting = rejectingAll(values, others);
        if (rejecting === undefined) {
          continue;
        }
        if (!isSameApplied(values.entry) || rejectingAll(values, others.filter(isSameApplied)) === undefined) {
          result.push({ values, rejecting, branch });
        }
        break;
      }
    }
  }
  return result;
};

/**
 * The keywords that only allow some values, with the ones that could be
 * parsed
 *
 * @type (mustPass: MustPass[]) => Values[]
 */
const valuesIn = (mustPass) => mustPass.flatMap((entry) => {
  const values = valuesOf(entry.keyword);
  const valueNodes = values?.valueNodes.filter((valueNode) => !isErrorNode(valueNode)) ?? [];
  return values === undefined || valueNodes.length === 0 ? [] : [{ entry, isConst: values.isConst, valueNodes }];
});
