import { fromJs } from "@hyperjump/browser";
import { visit } from "unist-util-visit";
import { noUrl } from "../../identifiers.js";
import { allowsNothing } from "../allows-nothing.js";
import { dependsOn, operationsOf, propertyOperations } from "../analysis.js";
import { nameInPlace, namesOf } from "../bounds.js";
import { documentForLint } from "../document.js";
import { evaluatorForLint } from "../evaluate.js";
import { mightMarkProperty } from "../evaluated.js";
import { branchesInPlace, creditedKeyword, keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";
import { nodeFor } from "../utilities.js";

/**
 * @import { Node } from "unist"
 * @import { Expression } from "../../kernel/kernel.d.ts"
 * @import { JsonSchemaDocumentNode, JsonSchemaNode, JsonSchemaTolerantNode } from "../../schema/schema-ast.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
 * @import { MustPass } from "../in-place.js"
 */

/**
 * A required property is `hasProperty`, and what applies to it is
 * `property` and `eachProperty` (`propertyOperations`), so no keyword is
 * named. Schemas that have to pass with the schema, like `allOf`'s and
 * `$ref`'s, count too (`keywordsThatMustPass`). An `eachProperty` with an
 * `unevaluated` selector applies to a property that nothing else in its
 * schema might mark (`mightMarkProperty`). A property required and rejected
 * in the same applied schema is reported there. A branch, like one of
 * `anyOf`, is checked with what has to pass with it (`branchesInPlace`).
 * What's required only sometimes, like by `dependentRequired` or `then`, is
 * checked with what's around it, but not the other way around. A schema for
 * property names (`eachPropertyName`) is evaluated on the name.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const contradictoryRequired = lintRule({ origin: "json-schema-lint:contradictory-required", url: "https://hyperjump.io/json-schema/linting/rules/contradictory-required/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  const lowered = document.schemas;
  const schemas = new Map([...lowered].map(([schemaNode, keywords]) => [schemaNode.location, keywords]));

  /** @type Map<string, JsonSchemaNode> */
  const schemaNodes = new Map();
  visit(tree, "json-schema", (node) => {
    const schemaNode = /** @type JsonSchemaNode */ (node);
    schemaNodes.set(schemaNode.location, schemaNode);
  });

  /** @type (entry: MustPass) => boolean */
  const rejectsUnevaluated = ({ keyword }) => operationsOf(keyword.group.expression)
    .some((operation) => operation.op === "eachProperty" && "unevaluated" in operation.select && allowsNothing(document, operation.of));

  /** @type (entry: MustPass, name: string) => boolean */
  const mightMark = ({ keyword, schema }, name) => {
    const owner = schemaNodes.get(schema);
    return owner === undefined || mightMarkProperty(document, owner, keyword, name);
  };

  /** @type (entry: MustPass, name: string) => boolean */
  const rejectsName = ({ keyword }, name) => operationsOf(keyword.group.expression).some((operation) => {
    if (operation.op !== "eachPropertyName") {
      return false;
    }

    const schemaNode = operation.of.op === "apply" ? schemaNodes.get(operation.of.schema) : undefined;
    return allowsNothing(document, operation.of)
      || (schemaNode !== undefined && evaluatorForLint(document).schema(schemaNode, stringNode(name)).valid === false);
  });

  // The keywords that don't allow a property, by its name
  /** @type (mustPass: MustPass[]) => (name: string) => MustPass[] */
  const rejectingIn = (mustPass) => {
    const applied = mustPass.map(({ keyword }) => keyword);
    const entries = new Map(mustPass.map((entry) => [entry.keyword, entry]));
    const unevaluated = mustPass.filter(rejectsUnevaluated);

    /** @type Map<string, MustPass[]> */
    const found = new Map();
    return (name) => {
      let result = found.get(name);
      if (result === undefined) {
        const rejecting = (propertyOperations(applied, name) ?? [])
          .filter(({ of }) => allowsNothing(document, of))
          .map(({ keyword }) => /** @type MustPass */ (entries.get(keyword)));
        result = [
          ...rejecting,
          ...unevaluated.filter((entry) => !mightMark(entry, name)),
          ...mustPass.filter((entry) => rejectsName(entry, name))
        ];
        found.set(name, result);
      }
      return result;
    };
  };

  for (const [schemaNode, keywords] of lowered) {
    const mustPass = keywordsThatMustPass(schemaNode, keywords, schemas);
    const required = requiredIn(mustPass);
    const rejecting = rejectingIn(mustPass);

    for (const { entry, name } of required) {
      const [rejectingEntry] = rejecting(name);
      if (rejectingEntry === undefined || isSameApplied(entry, rejectingEntry)) {
        continue;
      }

      const node = entry.applying ?? nodeFor(entry.keyword.keywordNode, name) ?? entry.keyword.keywordNode;
      file.message(`${reasonFor(name, entry, rejectingEntry)}, so no object is valid`, { ancestors: [node] });
    }

    // What's required only sometimes and rejected around it. If it's always
    // required, that's what's reported.
    const alwaysRequired = new Set(required.map(({ name }) => name));
    for (const { entry, name, inner, dependency, conditional } of requiredSometimesIn(mustPass, schemaNodes, schemas)) {
      const [rejectingEntry] = rejecting(name);
      if (rejectingEntry === undefined || isSameApplied(entry, rejectingEntry) || alwaysRequired.has(name)) {
        continue;
      }

      const node = entry.applying ?? inner;
      const but = `but ${nameInPlace(rejectingEntry)} doesn't allow it`;
      if (dependency === undefined) {
        const where = `'${conditional}'${inApplied(entry)}`;
        file.message(`'${name}' is required in ${where}, ${but}, so no object matches ${where}`, { ancestors: [node] });
      } else if (rejecting(dependency).length === 0) {
        file.message(`'${dependency}' requires '${name}'${inApplied(entry)}, ${but}, so no valid object has '${dependency}'`, { ancestors: [node] });
      }
    }

    // What's required in a branch and rejected around it, or the other way
    // around. If one side does both, that's what's reported.
    for (const branch of branchesInPlace(mustPass, schemaNodes, schemas)) {
      const requiredInBranch = requiredIn(branch.mustPass);
      const rejectingInBranch = rejectingIn(branch.mustPass);

      /** @type Set<string> */
      const reported = new Set();
      for (const { entry, name } of [...required, ...requiredInBranch]) {
        const around = rejecting(name);
        const inBranch = rejectingInBranch(name);
        const isReported = reported.has(name)
          || (around.length > 0 && required.some((other) => other.name === name))
          || (inBranch.length > 0 && requiredInBranch.some((other) => other.name === name));
        const others = entry.branch === undefined ? inBranch : around;
        if (isReported || others.length === 0 || others.some((other) => isSameApplied(entry, other))) {
          continue;
        }

        reported.add(name);
        file.message(`${reasonFor(name, entry, others[0])}, so no object matches ${branch.name}`, { ancestors: [branch.node] });
      }
    }
  }
});

export default contradictoryRequired;

/** @type (mustPass: MustPass[]) => { entry: MustPass; name: string }[] */
const requiredIn = (mustPass) => mustPass.flatMap((entry) => {
  return operationsOf(entry.keyword.group.expression).flatMap((operation) => {
    return operation.op === "hasProperty" ? [{ entry, name: operation.name }] : [];
  });
});

/**
 * A property that's required only sometimes. `entry` is the keyword that
 * says so, and `inner` is where the name is. It's either because of a
 * property it's a `dependency` of, or in `conditional`, like `then`.
 *
 * @typedef {{ entry: MustPass; name: string; inner: Node; dependency?: string; conditional?: string }} RequiredSometimes
 */

/**
 * What the branches of `cases` require: the ones of a dependency, like
 * `dependentRequired`'s, and the ones that are a sibling's value, like
 * `then`'s and `else`'s
 *
 * @type (mustPass: MustPass[], schemaNodes: Map<string, JsonSchemaNode>, schemas: Map<string, LoweredKeyword[]>) => RequiredSometimes[]
 */
const requiredSometimesIn = (mustPass, schemaNodes, schemas) => mustPass.flatMap((entry) => {
  const { keyword } = entry;
  const { keywordNode } = keyword;

  /** @type (then: Expression | null, dependency?: string) => RequiredSometimes[] */
  const requiredBy = (then, dependency) => operationsOf(then ?? { op: "pass" }).flatMap((operation) => {
    /** @type RequiredSometimes[] */
    const none = [];
    if (operation.op === "hasProperty" && dependency !== undefined) {
      const listNode = /** @type typeof keywordNode | undefined */ (nodeFor(keywordNode, dependency)) ?? keywordNode;
      return [{ entry, name: operation.name, inner: nodeFor(listNode, operation.name) ?? listNode, dependency }];
    }

    const schemaNode = operation.op === "apply" ? schemaNodes.get(operation.schema) : undefined;
    if (operation.op !== "apply" || schemaNode === undefined) {
      return none;
    }

    const applying = creditedKeyword(keyword, operation.schema);
    if (dependency === undefined && applying === keywordNode) {
      return none;
    }

    const conditional = dependency === undefined ? applying.children[0].value : undefined;
    return requiredIn(keywordsThatMustPass(schemaNode, schemas.get(operation.schema) ?? [], schemas)).map(({ entry: inSchema, name }) => ({
      entry,
      name,
      inner: inSchema.applying ?? nodeFor(inSchema.keyword.keywordNode, name) ?? inSchema.keyword.keywordNode,
      dependency,
      conditional
    }));
  });

  return operationsOf(keyword.group.expression).flatMap((operation) => {
    return operation.op === "cases"
      ? [...operation.cases.flatMap(([condition, then]) => requiredBy(then, dependsOn(condition))), ...requiredBy(operation.otherwise)]
      : [];
  });
});

/** @type (value: string) => JsonSchemaTolerantNode */
const stringNode = (value) => /** @type any */ (fromJs(value, noUrl));

/**
 * Whether two keywords are from the same applied schema, where it's
 * reported
 *
 * @type (a: MustPass, b: MustPass) => boolean
 */
const isSameApplied = (a, b) => a.via !== undefined && a.via === b.via;

/** @type (name: string, required: MustPass, rejecting: MustPass) => string */
const reasonFor = (name, required, rejecting) => {
  return `'${name}' is required${inApplied(required)}, but ${nameInPlace(rejecting)} doesn't allow it`;
};

/**
 * Where a keyword is, if it's in a schema that's applied, like " in 'allOf'"
 *
 * @type (entry: MustPass) => string
 */
const inApplied = ({ applying, branch }) => {
  return applying === undefined ? "" : ` in ${branch ?? namesOf([applying])}`;
};
