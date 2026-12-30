import { dependsOn, operationsOf } from "../analysis.js";
import { schemasIn } from "../applied.js";
import { documentForLint } from "../document.js";
import { creditedKeyword, keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";
import { requiredByOthers } from "../required-properties.js";
import { nodeFor } from "../utilities.js";

/**
 * @import { Expression } from "../../kernel/kernel.d.ts"
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
 */

/**
 * What requires a property is `hasProperty`, so no keyword is named. It's
 * looked for in what the schema's keywords require only sometimes, like
 * `dependentRequired`, and in the schemas written in keywords like `then`
 * and `anyOf`. The schema's own is only compared with referenced schemas, so
 * two places that require a property aren't both reported.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const redundantRequired = lintRule({ origin: "json-schema-lint:redundant-required", url: "https://hyperjump.io/json-schema/linting/rules/redundant-required/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  /** @type Map<string, LoweredKeyword[]> */
  const schemas = new Map([...document.schemas].map(([schemaNode, keywords]) => [schemaNode.location, keywords]));
  /** @type Map<string, JsonSchemaNode> */
  const schemaNodes = new Map([...document.schemas.keys()].map((schemaNode) => [schemaNode.location, schemaNode]));

  /** @type Set<object> */
  const reported = new Set();

  /** @type (keywordNode: JsonSchemaKeywordNode, name: string, reason: string) => void */
  const report = (keywordNode, name, reason) => {
    // There's nothing to remove if the name isn't there, like with
    // `requireAllExcept`
    const node = nodeFor(keywordNode, name);
    if (node !== undefined && !reported.has(node)) {
      reported.add(node);
      file.message(reason, { ancestors: [node] });
    }
  };

  // Subschemas come after the schemas they're in, and what's closest to a
  // property is the best reason
  for (const [schemaNode, keywords] of [...document.schemas].reverse()) {
    const byReference = requiredByReferences(schemaNode, keywords, schemas, schemaNodes);
    const own = new Set(keywords.flatMap(({ group }) => operationsOf(group.expression)
      .flatMap((operation) => operation.op === "hasProperty" ? [operation.name] : [])));

    for (const keyword of keywords) {
      const { group: { expression }, keywordNode } = keyword;

      /** @type Set<string> | undefined */
      let others;
      const required = () => {
        others ??= new Set([
          ...requiredByOthers(schemaNode, keywords.filter((other) => other === keyword || !isConditional(other)), schemas, keyword) ?? [],
          ...byReference.keys()
        ]);
        return others;
      };

      /** @type (name: string) => string */
      const alreadyRequired = (name) => {
        const applying = own.has(name) ? undefined : byReference.get(name);
        const by = applying === undefined ? "" : ` by '${applying}'`;
        return `'${name}' is already required${by}, so requiring it here has no effect`;
      };

      // `inKeyword` is the keyword the expression is from, and `list` is
      // where the names it requires are
      /** @type (expression: Expression, inKeyword: LoweredKeyword, list: JsonSchemaKeywordNode, present: string | undefined) => void */
      const check = (expression, inKeyword, list, present) => {
        if (expression.op === "hasProperty") {
          if (required().has(expression.name)) {
            report(list, expression.name, alreadyRequired(expression.name));
          } else if (expression.name === present) {
            report(list, expression.name, `'${expression.name}' is always present here, so requiring it has no effect`);
          }
        } else if (expression.op === "all" || expression.op === "any" || expression.op === "one") {
          expression.of.forEach((of) => check(of, inKeyword, list, present));
        } else if (expression.op === "cases") {
          for (const [condition, then] of expression.cases) {
            const dependency = dependsOn(condition);
            // unconditional-dependency reports a dependency on a required
            // property
            if (then !== null && (dependency === undefined || inKeyword !== keyword || !required().has(dependency))) {
              const entry = dependency === undefined ? undefined : nodeFor(inKeyword.keywordNode, dependency);
              check(then, inKeyword, /** @type JsonSchemaKeywordNode */ (entry ?? list), dependency ?? present);
            }
          }
          if (expression.otherwise !== null) {
            check(expression.otherwise, inKeyword, list, present);
          }
        } else if (expression.op === "apply") {
          const applied = schemaNodes.get(expression.schema);
          const written = [inKeyword.keywordNode, ...inKeyword.sourceNodes].flatMap((node) => schemasIn(/** @type any */ (node.children[1])));
          if (applied !== undefined && written.includes(applied)) {
            for (const inner of document.schemas.get(applied) ?? []) {
              check(inner.group.expression, inner, inner.keywordNode, present);
            }
          }
        }
      };

      for (const operation of operationsOf(expression)) {
        if (operation.op !== "hasProperty") {
          check(operation, keyword, keywordNode, undefined);
        } else if (byReference.has(operation.name)) {
          report(keywordNode, operation.name, `'${operation.name}' is already required by '${byReference.get(operation.name)}', so requiring it here has no effect`);
        }
      }
    }
  }
});

export default redundantRequired;

/** @type (keyword: LoweredKeyword) => boolean */
const isConditional = ({ group }) => operationsOf(group.expression).some(({ op }) => op === "any" || op === "one" || op === "cases");

/**
 * The properties that referenced schemas that have to pass require, with the
 * name of the keyword in the schema that applies each one, like `$ref`, or
 * `allOf` for a `$ref` in it
 *
 * @type (schemaNode: JsonSchemaNode, keywords: LoweredKeyword[], schemas: Map<string, LoweredKeyword[]>, schemaNodes: Map<string, JsonSchemaNode>) => Map<string, string>
 */
const requiredByReferences = (schemaNode, keywords, schemas, schemaNodes) => {
  /** @type Map<string, string> */
  const result = new Map();

  /** @type (keywords: LoweredKeyword[], applying?: string) => void */
  const visit = (keywords, applying) => {
    for (const keyword of keywords) {
      const written = schemasIn(/** @type any */ (keyword.keywordNode.children[1]));
      for (const operation of operationsOf(keyword.group.expression)) {
        const applied = operation.op === "apply" ? schemaNodes.get(operation.schema) : undefined;
        if (operation.op !== "apply" || applied === undefined) {
          continue;
        }

        const name = applying ?? creditedKeyword(keyword, operation.schema).children[0].value;
        const appliedKeywords = schemas.get(operation.schema) ?? [];
        if (written.includes(applied)) {
          visit(appliedKeywords, name);
          continue;
        }

        // A schema that applies this one says nothing more than it does
        const mustPass = keywordsThatMustPass(applied, appliedKeywords, schemas);
        if (applied !== schemaNode && !mustPass.some(({ schema }) => schema === schemaNode.location)) {
          for (const { keyword } of mustPass) {
            for (const required of operationsOf(keyword.group.expression)) {
              if (required.op === "hasProperty" && !result.has(required.name)) {
                result.set(required.name, name);
              }
            }
          }
        }
      }
    }
  };

  visit(keywords);
  return result;
};
