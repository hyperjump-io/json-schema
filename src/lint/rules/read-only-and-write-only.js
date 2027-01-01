import { nameInPlace } from "../bounds.js";
import { lastInDocument } from "../document-order.js";
import { documentForLint } from "../document.js";
import { branchesInPlace, keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
 * @import { MustPass } from "../in-place.js"
 */

const readOnlyUri = "https://json-schema.org/keyword/readOnly";
const writeOnlyUri = "https://json-schema.org/keyword/writeOnly";

/**
 * If one is true in any schema that applies to a value, it's true for the
 * value, so the ones in schemas that have to pass count
 * (`keywordsThatMustPass`). If both are true in the same applied schema,
 * it's reported there. A branch, like one of `anyOf`, is checked with what
 * has to pass with it (`branchesInPlace`).
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const readOnlyAndWriteOnly = lintRule({ origin: "json-schema-lint:read-only-and-write-only", url: "https://hyperjump.io/json-schema/linting/rules/read-only-and-write-only/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  /** @type Map<string, LoweredKeyword[]> */
  const schemas = new Map([...document.schemas].map(([schemaNode, keywords]) => [schemaNode.location, keywords]));
  /** @type Map<string, JsonSchemaNode> */
  const schemaNodes = new Map([...document.schemas.keys()].map((schemaNode) => [schemaNode.location, schemaNode]));

  for (const [schemaNode, keywords] of document.schemas) {
    const mustPass = keywordsThatMustPass(schemaNode, keywords, schemas);
    if (bothTrue(mustPass) !== undefined) {
      const both = bothTrue(mustPass.filter(({ via }) => {
        return via === undefined || bothTrue(mustPass.filter((entry) => entry.via === via)) === undefined;
      }));
      if (both !== undefined) {
        const node = lastInDocument(tree, both.map(({ keyword, applying }) => applying ?? keyword.keywordNode));
        file.message(`${reasonFor(both)}, so the value is never retrieved and can't be changed`, { ancestors: [node] });
      }
      continue;
    }

    for (const branch of branchesInPlace(mustPass, schemaNodes, schemas)) {
      // If it's so in the branch, or in the applied schema it's in, it's
      // reported there
      const around = mustPass.filter(({ via }) => via === undefined || via !== branch.via);
      const both = bothTrue([...around, ...branch.mustPass]);
      if (both !== undefined && bothTrue(branch.mustPass) === undefined) {
        file.message(`${reasonFor(both)}, so a value that matches ${branch.name} is never retrieved and can't be changed`, { ancestors: [branch.node] });
      }
    }
  }
});

export default readOnlyAndWriteOnly;

/**
 * A `readOnly` and a `writeOnly` that are true, if there are both
 *
 * @type (entries: MustPass[]) => MustPass[] | undefined
 */
const bothTrue = (entries) => {
  const readOnly = entries.find((entry) => isTrue(entry, readOnlyUri));
  const writeOnly = entries.find((entry) => isTrue(entry, writeOnlyUri));
  return readOnly === undefined || writeOnly === undefined ? undefined : [readOnly, writeOnly];
};

/**
 * `false` is the same as leaving the keyword out, so only `true` annotates
 *
 * @type (entry: MustPass, uri: string) => boolean
 */
const isTrue = ({ keyword: { keywordNode, group } }, uri) => keywordNode.keywordUri === uri && group.expression.op === "annotate";

/** @type (both: MustPass[]) => string */
const reasonFor = (both) => `${both.map(nameInPlace).join(" and ")} are both true`;
