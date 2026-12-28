import { operationsOf, selects, typeIsOf } from "../analysis.js";
import { nameInPlace, second } from "../bounds.js";
import { documentForLint } from "../document.js";
import { keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";
import { list } from "../list.js";
import { nodeFor } from "../utilities.js";

/**
 * @import { JsonSchemaDocumentNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 * @import { Expression, Selector, TypeName } from "../../kernel/kernel.d.ts"
 * @import { LoweredKeyword } from "../lower.d.ts"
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
 * Something that has to pass, and the keywords that say what types it
 * allows: a keyword itself, or the ones of the schema it applies to a
 * property
 *
 * @typedef {{ entry: MustPass; keywords: LoweredKeyword[] }} Typed
 */

/**
 * Types are what `typeIs` allows, so no keyword is named, and the ones in
 * schemas that have to pass with the schema count (`keywordsThatMustPass`).
 * The types of a property are the ones in every schema applied to it
 * (`property`, and `eachProperty` that selects it). Types that contradict
 * each other in the same applied schema are reported there.
 *
 * @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void>
 */
const contradictoryTypes = lintRule({ origin: "json-schema-lint:contradictory-types", url: "https://hyperjump.io/json-schema/linting/rules/contradictory-types/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  /** @type Map<string, LoweredKeyword[]> */
  const schemas = new Map([...document.schemas].map(([schemaNode, keywords]) => [schemaNode.location, keywords]));
  /** @type Map<string, JsonSchemaNode> */
  const schemaNodes = new Map([...document.schemas.keys()].map((schemaNode) => [schemaNode.location, schemaNode]));

  // The keywords with types in a schema and what has to pass with it, by
  // the schema's location, because more than one can apply the same schema
  /** @type Map<string, LoweredKeyword[]> */
  const typeKeywords = new Map();
  /** @type (expression: Expression) => LoweredKeyword[] */
  const typeKeywordsOf = (expression) => {
    const schemaNode = expression.op === "apply" ? schemaNodes.get(expression.schema) : undefined;
    if (schemaNode === undefined) {
      return [];
    }

    let result = typeKeywords.get(schemaNode.location);
    if (result === undefined) {
      result = keywordsThatMustPass(schemaNode, schemas.get(schemaNode.location) ?? [], schemas)
        .map(({ keyword }) => keyword)
        .filter(hasTypes);
      typeKeywords.set(schemaNode.location, result);
    }
    return result;
  };

  for (const [schemaNode, keywords] of document.schemas) {
    const mustPass = keywordsThatMustPass(schemaNode, keywords, schemas);

    const contradicting = contradiction(mustPass
      .filter(({ keyword }) => hasTypes(keyword))
      .map((entry) => ({ entry, keywords: [entry.keyword] })));
    if (contradicting !== undefined) {
      const node = contradicting.map(({ entry }) => entry.applying ?? entry.keyword.keywordNode).reduce(second);
      file.message(`${reasonFor(contradicting.map(typesText))}, so nothing is valid`, { ancestors: [node] });
    }

    const { byName, selecting, required } = propertiesIn(mustPass);
    for (const [name, applied] of byName) {
      const typed = [...applied, ...selecting.filter(({ select }) => selects(select, name))]
        .map(({ entry, of }) => ({ entry, keywords: typeKeywordsOf(of) }))
        // One that allows no types on its own is reported where it is
        .filter(({ keywords }) => keywords.length > 0 && !allowNothing(keywords));
      const contradicting = contradiction(typed);
      if (contradicting === undefined) {
        continue;
      }

      const [first, ...rest] = contradicting.map(typesText);
      const result = required.has(name) ? "no object is valid" : `'${name}' is never valid`;
      const node = contradicting
        .map(({ entry: { keyword: { keywordNode }, applying } }) => applying ?? nodeFor(keywordNode, name) ?? keywordNode)
        .reduce(second);
      file.message(`${reasonFor([`${first} for '${name}'`, ...rest])}, so ${result}`, { ancestors: [node] });
    }
  }
});

export default contradictoryTypes;

/** @type (keyword: LoweredKeyword) => boolean */
const hasTypes = (keyword) => typeIsOf([keyword]) !== undefined;

/** @type (keywords: LoweredKeyword[]) => boolean */
const allowNothing = (keywords) => typeIsOf(keywords)?.types.size === 0;

/**
 * What has to pass and has no type in common, if there is any that isn't
 * all from the same applied schema. Usually it's two of them, but three can
 * have no type in common when each two do.
 *
 * @type (typed: Typed[]) => Typed[] | undefined
 */
const contradiction = (typed) => {
  const last = typed.findIndex((_, index) => allowNothing(typed.slice(0, index + 1).flatMap(({ keywords }) => keywords)));
  if (last === -1) {
    return;
  }

  const other = typed.slice(0, last).find(({ keywords }) => allowNothing([...keywords, ...typed[last].keywords]));
  const contradicting = other === undefined ? typed.slice(0, last + 1) : [other, typed[last]];
  const [{ entry: { via } }] = contradicting;
  return via !== undefined && contradicting.every(({ entry }) => entry.via === via) ? undefined : contradicting;
};

/** @typedef {{ entry: MustPass; of: Expression }} Applied */

/**
 * @typedef {{
 *   byName: Map<string, Applied[]>;
 *   selecting: (Applied & { select: Selector })[];
 *   required: Set<string>;
 * }} Properties
 */

/**
 * What keywords apply to properties: to a property by name, and to the
 * properties a selector selects, and the properties they require. An
 * `unevaluated` selector isn't included, because what it selects depends on
 * the object.
 *
 * @type (mustPass: MustPass[]) => Properties
 */
const propertiesIn = (mustPass) => {
  /** @type Properties["byName"] */
  const byName = new Map();
  /** @type Properties["selecting"] */
  const selecting = [];
  /** @type Set<string> */
  const required = new Set();
  for (const entry of mustPass) {
    for (const operation of operationsOf(entry.keyword.group.expression)) {
      if (operation.op === "property") {
        const applied = byName.get(operation.name) ?? [];
        applied.push({ entry, of: operation.of });
        byName.set(operation.name, applied);
      } else if (operation.op === "eachProperty" && !("unevaluated" in operation.select)) {
        selecting.push({ entry, select: operation.select, of: operation.of });
      } else if (operation.op === "hasProperty") {
        required.add(operation.name);
      }
    }
  }
  return { byName, selecting, required };
};

/** @type (allows: string[]) => string */
const reasonFor = (allows) => allows.length === 2 ? allows.join(", but ") : list(allows);

/**
 * What something allows, like "'type' in '$ref' allows only strings"
 *
 * @type (typed: Typed) => string
 */
const typesText = ({ entry, keywords }) => {
  const types = [...typeIsOf(keywords)?.types ?? []].map((type) => plurals[type]);
  return `${nameInPlace(entry)} allows only ${types.join(" or ")}`;
};
