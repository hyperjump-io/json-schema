import { visit } from "unist-util-visit";
import { allowsNothing } from "../allows-nothing.js";
import { operationsOf, propertyOperations } from "../analysis.js";
import { nameInPlace, namesOf } from "../bounds.js";
import { documentForLint } from "../document.js";
import { mightMarkProperty } from "../evaluated.js";
import { branchesInPlace, keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";
import { nodeFor } from "../utilities.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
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
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const requiredPropertyNotAllowed = lintRule({ origin: "json-schema-lint:required-property-not-allowed", url: "https://hyperjump.io/json-schema/linting/rules/required-property-not-allowed/" }, async (tree, file) => {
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
        result = [...rejecting, ...unevaluated.filter((entry) => !mightMark(entry, name))];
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

export default requiredPropertyNotAllowed;

/** @type (mustPass: MustPass[]) => { entry: MustPass; name: string }[] */
const requiredIn = (mustPass) => mustPass.flatMap((entry) => {
  return operationsOf(entry.keyword.group.expression).flatMap((operation) => {
    return operation.op === "hasProperty" ? [{ entry, name: operation.name }] : [];
  });
});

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
