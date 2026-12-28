import { allowsNothing } from "../allows-nothing.js";
import { operationsOf } from "../analysis.js";
import { nameInPlace } from "../bounds.js";
import { documentForLint } from "../document.js";
import { keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";
import { schemaRelations } from "../redundant-schemas.js";

/**
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 * @import { Expression } from "../../kernel/kernel.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
 * @import { MustPass } from "../in-place.js"
 */

/**
 * A keyword that lowers to `not` rejects everything if what else has to
 * pass (`keywordsThatMustPass`) implies what it's `not` of, so no keyword is
 * named. If that's so in the applied schema the `not` is in, it's reported
 * there.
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

  for (const [schemaNode, keywords] of document.schemas) {
    const mustPass = keywordsThatMustPass(schemaNode, keywords, schemas);
    for (const entry of mustPass) {
      const { expression } = entry.keyword.group;
      if (expression.op !== "not") {
        continue;
      }

      const { implies } = relationsFrom(schemaNode);
      /** @type (entries: MustPass[]) => boolean */
      const areRejected = (entries) => implies(allOf(entries), expression.of);

      // The keywords of a schema that's followed are there themselves. One
      // that allows nothing isn't contradicted by `not`.
      const others = mustPass.filter((other) => {
        const { expression } = other.keyword.group;
        return other !== entry
          && !operationsOf(expression).some((operation) => operation.op === "apply" && schemas.has(operation.schema))
          && !allowsNothing(document, expression);
      });

      // `not` of what allows everything rejects everything on its own
      if (areRejected([]) || !areRejected(others)) {
        continue;
      }
      if (entry.via !== undefined && areRejected(others.filter(({ via }) => via === entry.via))) {
        continue;
      }

      const other = others.find((other) => areRejected([other]));
      const allowed = other === undefined ? "the other keywords allow" : `that ${nameInPlace(other)} allows`;
      file.message(`${nameInPlace(entry)} rejects everything ${allowed}, so nothing is valid`, { ancestors: [entry.applying ?? entry.keyword.keywordNode] });
    }
  }
});

export default contradictoryNot;

/** @type (entries: MustPass[]) => Expression */
const allOf = (entries) => ({ op: "all", of: entries.map(({ keyword }) => keyword.group.expression) });
