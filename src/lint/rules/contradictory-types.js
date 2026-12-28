import { typeIsOf } from "../analysis.js";
import { namesOf, second } from "../bounds.js";
import { documentForLint } from "../document.js";
import { keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";
import { list } from "../list.js";

/**
 * @import { JsonSchemaDocumentNode } from "../../schema/schema-ast.d.ts"
 * @import { TypeName } from "../../kernel/kernel.d.ts"
 * @import { MustPass } from "../in-place.js"
 */

/** @type Record<TypeName, string> */
const plurals = {
  null: "null",
  boolean: "booleans",
  number: "numbers",
  integer: "integers",
  string: "strings",
  array: "arrays",
  object: "objects"
};

/**
 * Types are what `typeIs` allows, so no keyword is named, and the ones in
 * schemas that have to pass with the schema count (`keywordsThatMustPass`).
 * Types that contradict each other in the same applied schema are reported
 * there.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const contradictoryTypes = lintRule({ origin: "json-schema-lint:contradictory-types", url: "https://hyperjump.io/json-schema/linting/rules/contradictory-types/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  const schemas = new Map([...document.schemas].map(([schemaNode, keywords]) => [schemaNode.location, keywords]));
  for (const [schemaNode, keywords] of document.schemas) {
    const typed = keywordsThatMustPass(schemaNode, keywords, schemas).filter(({ keyword }) => typeIsOf([keyword]) !== undefined);
    const last = typed.findIndex((_, index) => allowNothing(typed.slice(0, index + 1)));
    if (last === -1) {
      continue;
    }

    // Usually two keywords contradict each other, but three can have no type
    // in common when each two do
    const other = typed.slice(0, last).find((entry) => allowNothing([entry, typed[last]]));
    const contradicting = other === undefined ? typed.slice(0, last + 1) : [other, typed[last]];
    const [{ via }] = contradicting;
    if (via !== undefined && contradicting.every((entry) => entry.via === via)) {
      continue;
    }

    const allows = contradicting.map(typesText);
    const reason = allows.length === 2 ? allows.join(", but ") : list(allows);
    const node = contradicting.map(({ keyword, applying }) => applying ?? keyword.keywordNode).reduce(second);
    file.message(`${reason}, so nothing is valid`, { ancestors: [node] });
  }
});

export default contradictoryTypes;

/** @type (entries: MustPass[]) => boolean */
const allowNothing = (entries) => typeIsOf(entries.map(({ keyword }) => keyword))?.types.size === 0;

/**
 * What a keyword allows, like "'type' in '$ref' allows only strings"
 *
 * @type (entry: MustPass) => string
 */
const typesText = ({ keyword, applying }) => {
  const types = [...typeIsOf([keyword])?.types ?? []].map((type) => plurals[type]);
  const where = applying === undefined ? "" : ` in ${namesOf([applying])}`;
  return `${namesOf([keyword.keywordNode])}${where} allows only ${types.join(" or ")}`;
};
