import { allowsNothing } from "../allows-nothing.js";
import { operationsOf } from "../analysis.js";
import { nameInPlace } from "../bounds.js";
import { valuesOf } from "../const-or-enum-keywords.js";
import { documentForLint } from "../document.js";
import { branchesInPlace, keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";
import { schemaRelations } from "../redundant-schemas.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 * @import { Expression } from "../../kernel/kernel.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
 * @import { MustPass } from "../in-place.js"
 */

/**
 * A keyword that lowers to `not` rejects everything if what else has to
 * pass (`keywordsThatMustPass`) implies what it's `not` of, so no keyword is
 * named. If that's so in the applied schema the `not` is in, it's reported
 * there. A branch, like one of `anyOf`, is checked with what has to pass
 * with it (`branchesInPlace`). With a `const` or `enum`, `impossible-value`
 * reports the values that `not` rejects.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const contradictoryNot = lintRule({ origin: "json-schema-lint:contradictory-not", url: "https://hyperjump.io/json-schema/linting/rules/contradictory-not/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  /** @type Map<string, LoweredKeyword[]> */
  const schemas = new Map([...document.schemas].map(([schemaNode, keywords]) => [schemaNode.location, keywords]));
  const relationsFrom = schemaRelations(document);

  /** @type Map<string, JsonSchemaNode> */
  const schemaNodes = new Map([...document.schemas.keys()].map((schemaNode) => [schemaNode.location, schemaNode]));

  // The keywords that a `not` can contradict. The keywords of a schema that's
  // followed are there themselves. One that allows nothing isn't contradicted
  // by `not`.
  /** @type (mustPass: MustPass[]) => MustPass[] */
  const assertingIn = (mustPass) => mustPass.filter(({ keyword: { group: { expression } } }) => {
    return !operationsOf(expression).some((operation) => operation.op === "apply" && schemas.has(operation.schema))
      && !allowsNothing(document, expression);
  });

  for (const [schemaNode, keywords] of document.schemas) {
    const mustPass = keywordsThatMustPass(schemaNode, keywords, schemas);
    const branches = branchesInPlace(mustPass, schemaNodes, schemas);
    if (![...mustPass, ...branches.flatMap(({ mustPass }) => mustPass)].some(isNot)) {
      continue;
    }

    const { implies, excludes } = relationsFrom(schemaNode);

    // Whether `not` rejects everything the other keywords allow. `not` of
    // what allows everything does on its own, and if the others contradict
    // each other, that isn't because of `not`.
    /** @type (not: MustPass, others: MustPass[]) => boolean */
    const rejectsAll = (not, others) => {
      const { expression } = not.keyword.group;
      const contradicted = others.filter((other) => other !== not);
      return expression.op === "not"
        && implies(allOf(contradicted), expression.of)
        && !implies(allOf([]), expression.of)
        && !excludes(allOf(contradicted), allOf([]));
    };

    /** @type (not: MustPass, others: MustPass[]) => string */
    const reasonFor = (not, others) => {
      const other = others.find((other) => other !== not && rejectsAll(not, [other]));
      const allowed = other === undefined ? "the other keywords allow" : `that ${nameInPlace(other)} allows`;
      return `${nameInPlace(not)} rejects everything ${allowed}`;
    };

    const asserting = assertingIn(mustPass);
    if (asserting.some(hasValues)) {
      continue;
    }

    const contradictory = mustPass.filter((entry) => isNot(entry) && rejectsAll(entry, asserting));
    for (const not of contradictory) {
      if (not.via === undefined || !rejectsAll(not, asserting.filter(({ via }) => via === not.via))) {
        file.message(`${reasonFor(not, asserting)}, so nothing is valid`, { ancestors: [not.applying ?? not.keyword.keywordNode] });
      }
    }
    if (contradictory.length > 0) {
      continue;
    }

    for (const branch of branches) {
      const inBranch = assertingIn(branch.mustPass);
      if (inBranch.some(hasValues)) {
        continue;
      }

      const around = asserting.filter(({ keyword }) => keyword !== branch.keyword);
      const sameApplied = around.filter(({ via }) => branch.via !== undefined && via === branch.via);
      const not = [...mustPass, ...branch.mustPass].filter(isNot).find((not) => rejectsAll(not, [...around, ...inBranch]));
      // If it's so in the branch, or in the applied schema it's in, it's
      // reported there
      if (not !== undefined && !branch.mustPass.some((entry) => isNot(entry) && rejectsAll(entry, inBranch))
        && !(branch.via !== undefined && not.via === branch.via && rejectsAll(not, [...sameApplied, ...inBranch]))) {
        file.message(`${reasonFor(not, [...around, ...inBranch])}, so ${branch.name} never matches`, { ancestors: [branch.node] });
      }
    }
  }
});

export default contradictoryNot;

/** @type (entry: MustPass) => boolean */
const isNot = ({ keyword }) => keyword.group.expression.op === "not";

/** @type (entry: MustPass) => boolean */
const hasValues = ({ keyword }) => valuesOf(keyword) !== undefined;

/** @type (entries: MustPass[]) => Expression */
const allOf = (entries) => ({ op: "all", of: entries.map(({ keyword }) => keyword.group.expression) });
