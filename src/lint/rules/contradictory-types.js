import { operationsOf, selects, typeIsOf } from "../analysis.js";
import { nameInPlace } from "../bounds.js";
import { lastInDocument } from "../document-order.js";
import { documentForLint } from "../document.js";
import { branchesInPlace, keywordsThatMustPass } from "../in-place.js";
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
 * each other in the same applied schema are reported there. A branch, like
 * one of `anyOf`, is checked with what has to pass with it
 * (`branchesInPlace`).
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

  /** @type (properties: Properties, name: string) => Typed[] */
  const typedProperty = ({ byName, selecting }, name) => {
    return [...byName.get(name) ?? [], ...selecting.filter(({ select }) => selects(select, name))]
      .map(({ entry, of }) => ({ entry, keywords: typeKeywordsOf(of) }))
      // One that allows no types on its own is reported where it is
      .filter(({ keywords }) => keywords.length > 0 && !allowNothing(keywords));
  };

  for (const [schemaNode, keywords] of document.schemas) {
    const mustPass = keywordsThatMustPass(schemaNode, keywords, schemas);

    const typed = typedKeywords(mustPass);
    const contradicting = contradiction(typed);
    if (contradicting !== undefined) {
      const node = lastInDocument(tree, contradicting.map(({ entry }) => entry.applying ?? entry.keyword.keywordNode));
      file.message(`${reasonFor(contradicting.map(typesText))}, so nothing is valid`, { ancestors: [node] });
    }

    const properties = propertiesIn(mustPass);
    const { byName, required } = properties;
    for (const name of byName.keys()) {
      const contradicting = contradiction(typedProperty(properties, name));
      if (contradicting === undefined) {
        continue;
      }

      const result = required.has(name) ? "no object is valid" : `'${name}' is never valid`;
      const nodes = contradicting
        .map(({ entry: { keyword: { keywordNode }, applying } }) => applying ?? nodeFor(keywordNode, name) ?? keywordNode);
      const node = lastInDocument(tree, nodes);
      file.message(`${reasonForProperty(contradicting, name)}, so ${result}`, { ancestors: [node] });
    }

    for (const branch of branchesInPlace(mustPass, schemaNodes, schemas)) {
      const inBranch = typedKeywords(branch.mustPass);
      // One that allows no types on its own is reported where it is
      const contradicting = allowNothing(inBranch.flatMap(({ keywords }) => keywords))
        ? undefined
        : contradiction([...typed, ...inBranch]);
      if (contradicting?.some(isInBranch)) {
        file.message(`${reasonFor(contradicting.map(typesText))}, so ${branch.name} never matches`, { ancestors: [branch.node] });
        continue;
      }

      // Without a property that isn't required, the branch can still match
      const propertiesInBranch = propertiesIn(branch.mustPass);
      for (const name of new Set([...required, ...propertiesInBranch.required])) {
        const contradicting = contradiction([...typedProperty(properties, name), ...typedProperty(propertiesInBranch, name)]);
        if (contradicting?.some(isInBranch) && !contradicting.every(isInBranch)) {
          file.message(`${reasonForProperty(contradicting, name)}, so ${branch.name} never matches`, { ancestors: [branch.node] });
          break;
        }
      }
    }
  }
});

export default contradictoryTypes;

/** @type (mustPass: MustPass[]) => Typed[] */
const typedKeywords = (mustPass) => mustPass
  .filter(({ keyword }) => hasTypes(keyword))
  .map((entry) => ({ entry, keywords: [entry.keyword] }));

/** @type (typed: Typed) => boolean */
const isInBranch = ({ entry }) => entry.branch !== undefined;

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

/** @type (contradicting: Typed[], name: string) => string */
const reasonForProperty = (contradicting, name) => {
  const [first, ...rest] = contradicting.map(typesText);
  return reasonFor([`${first} for '${name}'`, ...rest]);
};

/**
 * What something allows, like "'type' in '$ref' allows only strings"
 *
 * @type (typed: Typed) => string
 */
const typesText = ({ entry, keywords }) => {
  const types = [...typeIsOf(keywords)?.types ?? []].map((type) => plurals[type]);
  return `${nameInPlace(entry)} allows only ${types.join(" or ")}`;
};
