import { operationsOf } from "./analysis.js";

/**
 * @import { Node } from "unist"
 * @import { JsonSchemaKeywordNode, JsonSchemaNode } from "../schema/schema-ast.d.ts"
 * @import { LoweredKeyword } from "./lower.d.ts"
 */

/**
 * A keyword that has to pass for a schema to pass. `schema` is the location
 * of the schema the keyword is in. For a keyword of a schema the schema
 * applies, `applying` is the keyword in the schema that it counts as, and
 * `via` is the location of the schema that keyword applies, which has the
 * keyword in its own group. Both are undefined for the schema's own
 * keywords. `branch` is the name of the branch it's in, if it's from
 * {@link branchesInPlace}.
 *
 * @typedef {{ keyword: LoweredKeyword; schema: string; applying?: JsonSchemaKeywordNode; via?: string; branch?: string }} MustPass
 */

/**
 * A schema in a keyword like `anyOf` or `oneOf`, where only some have to
 * pass. `keyword` is that keyword, `name` is what a message calls the branch,
 * like "'anyOf/0'", and `node` is where it is in the schema that's checked. `mustPass` are the keywords that
 * have to pass for it to match. `via` is the keyword's own, and theirs too, so
 * a branch and a keyword from the same applied schema are known to be.
 *
 * @typedef {{ keyword: LoweredKeyword; name: string; node: Node; via?: string; mustPass: MustPass[] }} Branch
 */

/**
 * A schema's keywords, and the keywords of the schemas it applies in place
 * that have to pass whenever it does, from what they lower to. An `apply`
 * that's a keyword's expression or in its `all` has to pass, like `allOf`'s
 * and `$ref`'s. What's applied in `any`, `one`, `not`, or `cases` doesn't.
 * Applied schemas are followed, if they're in `schemas`, by location, and
 * each one once, so a schema that applies itself stops. What an applied
 * schema's keywords say counts as the keyword in the schema that applied it
 * (see {@link creditedKeyword}).
 *
 * @type (schemaNode: JsonSchemaNode, keywords: LoweredKeyword[], schemas: Map<string, LoweredKeyword[]>) => MustPass[]
 */
export const keywordsThatMustPass = (schemaNode, keywords, schemas) => {
  /** @type MustPass[] */
  const result = [];
  /** @type Set<string> */
  const followed = new Set([schemaNode.location]);

  /** @type (schema: string, keywords: LoweredKeyword[], applying?: JsonSchemaKeywordNode, via?: string) => void */
  const follow = (schema, keywords, applying, via) => {
    for (const keyword of keywords) {
      result.push({ keyword, schema, applying, via });
      for (const operation of operationsOf(keyword.group.expression)) {
        const applied = operation.op === "apply" ? schemas.get(operation.schema) : undefined;
        if (operation.op !== "apply" || applied === undefined || followed.has(operation.schema)) {
          continue;
        }

        followed.add(operation.schema);
        follow(operation.schema, applied, applying ?? creditedKeyword(keyword, operation.schema), via ?? operation.schema);
      }
    }
  };

  follow(schemaNode.location, keywords);
  return result;
};

/**
 * The branches of the keywords that have to pass for a schema to pass
 * ({@link keywordsThatMustPass}). A branch matches only if what has to pass
 * for it passes together with the rest of `mustPass`. The branches of a
 * branch aren't included.
 *
 * @type (mustPass: MustPass[], schemaNodes: Map<string, JsonSchemaNode>, schemas: Map<string, LoweredKeyword[]>) => Branch[]
 */
export const branchesInPlace = (mustPass, schemaNodes, schemas) => {
  return mustPass.flatMap(({ keyword, applying, via }) => {
    const { group: { expression }, keywordNode } = keyword;
    const valueNode = keywordNode.children[1];
    if ((expression.op !== "any" && expression.op !== "one") || valueNode.jsonType !== "array" || valueNode.children.length !== expression.of.length) {
      return [];
    }

    return expression.of.flatMap((of, index) => {
      const schemaNode = of.op === "apply" ? schemaNodes.get(of.schema) : undefined;
      if (schemaNode === undefined) {
        return [];
      }

      const branch = `'${keywordNode.children[0].value}/${index}'`;
      const name = applying === undefined ? branch : `${branch} in '${applying.children[0].value}'`;
      return [{
        keyword,
        name,
        node: applying ?? valueNode.children[index],
        via,
        mustPass: keywordsThatMustPass(schemaNode, schemas.get(schemaNode.location) ?? [], schemas)
          .map(({ keyword, schema }) => ({ keyword, schema, applying: applying ?? keywordNode, via, branch: name }))
      }];
    });
  });
};

/**
 * The keyword in a schema that a schema one of its keywords applies counts
 * as: the keyword whose value the applied schema is in, which can be a
 * sibling it reads (`then` for `if`), or the keyword itself, for a
 * reference
 *
 * @type (keyword: LoweredKeyword, schema?: string) => JsonSchemaKeywordNode
 */
export const creditedKeyword = ({ group, keywordNode, sourceNodes }, schema) => {
  const index = schema === undefined ? -1 : group.sources.findIndex((source) => isIn(schema, source));
  return index === -1 ? keywordNode : sourceNodes[index];
};

/**
 * Whether a location is at or under another
 *
 * @type (location: string, parent: string) => boolean
 */
const isIn = (location, parent) => location === parent || location.startsWith(`${parent}/`);
