import { formatOfKeyword, keywordAppliesTo, typeIsOf } from "../analysis.js";
import { nameInPlace } from "../bounds.js";
import { documentForLint } from "../document.js";
import { keywordsThatMustPass } from "../in-place.js";
import { lintRule } from "../lint-rule.js";
import { list } from "../list.js";
import { schemaGroup } from "../schema-group.js";
import { findKeyword } from "../utilities.js";

/**
 * @import { JsonType } from "@hyperjump/browser"
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode, JsonSchemaNode } from "../../schema/schema-ast.d.ts"
 * @import { TypeName } from "../../kernel/kernel.d.ts"
 * @import { LintDocument } from "../document.d.ts"
 * @import { MustPass } from "../in-place.js"
 * @import { LoweredKeyword } from "../lower.d.ts"
 */

const plurals = {
  null: "null",
  boolean: "booleans",
  number: "numbers",
  string: "strings",
  array: "arrays",
  object: "objects"
};

/**
 * A `type` that has to pass where a schema applies, and what a message calls
 * it. `isOwn` is whether it's in the schema itself.
 *
 * @typedef {{ keyword: LoweredKeyword; name: string; isOwn: boolean }} TypeInPlace
 */

/** @type import("unified-lint-rule").Plugin<JsonSchemaDocumentNode, void> */
const keywordForDisallowedType = lintRule({ origin: "json-schema-lint:keyword-for-disallowed-type", url: "https://hyperjump.io/json-schema/linting/rules/keyword-for-disallowed-type/" }, async (tree, file) => {
  const document = await documentForLint(tree, file);
  if (document === undefined) {
    return;
  }

  const typesInPlace = typesInPlaceIn(document);
  for (const [schemaNode, keywords] of document.schemas) {
    const types = typesInPlace(schemaNode);
    if (types.length === 0 || schemaNode.jsonType !== "object") {
      continue;
    }

    // The schema's own `type` is enough to say why, so the others are only
    // named if it allows the keyword
    const own = types.filter(({ isOwn }) => isOwn);
    for (const keywordNode of /** @type JsonSchemaKeywordNode[] */ (schemaNode.children)) {
      // A keyword with no effect applies to nothing, which other rules
      // report. A format that could apply to any type isn't reported.
      const applies = keywordAppliesTo(document, keywords, keywordNode);
      if (applies.length === 0) {
        continue;
      }

      const disallowing = [own, types].map((types) => disallowingTypes(types, applies)).find((types) => types.length > 0);
      if (disallowing !== undefined) {
        const format = formatOfKeyword(keywords, keywordNode);
        const label = format === undefined ? `'${keywordNode.children[0].value}'` : `The '${format}' format`;
        const typeList = applies.map((type) => plurals[type]).join(" or ");
        const names = [...new Set(disallowing.map(({ name }) => name))];
        file.message(`${label} applies only to ${typeList}, which ${list(names)} ${names.length === 1 ? "doesn't" : "don't"} allow`, { ancestors: [keywordNode] });
      }
    }
  }
});

export default keywordForDisallowedType;

/**
 * The `type`s that don't allow some of the types a keyword applies to, if
 * together they allow none of them. If they contradict each other, every
 * keyword would be reported, so there are none.
 *
 * @type (types: TypeInPlace[], applies: JsonType[]) => TypeInPlace[]
 */
const disallowingTypes = (types, applies) => {
  const together = typeIsOf(types.map(({ keyword }) => keyword));
  if (together === undefined || together.types.size === 0) {
    return [];
  }

  const allowed = allowedTypes(together.types);
  if (applies.some((type) => allowed.has(type))) {
    return [];
  }

  return types.filter(({ keyword }) => {
    const allowed = allowedTypes(/** @type NonNullable<ReturnType<typeof typeIsOf>> */ (typeIsOf([keyword])).types);
    return applies.some((type) => !allowed.has(type));
  });
};

/**
 * Finds the `type`s that have to pass wherever a schema applies: its own, the
 * ones in the schemas it applies that have to pass, and the ones that have to
 * pass for the schemas it's in that apply it in place, like the one next to
 * the `anyOf` it's in. What refers to a schema isn't followed, because a
 * definition can be meant for other types too.
 *
 * @type (document: LintDocument) => (schemaNode: JsonSchemaNode) => TypeInPlace[]
 */
const typesInPlaceIn = (document) => {
  const schemas = new Map([...document.schemas].map(([schemaNode, keywords]) => [schemaNode.location, keywords]));

  /** @type Map<JsonSchemaNode, MustPass[]> */
  const found = new Map();
  /** @type (schemaNode: JsonSchemaNode) => MustPass[] */
  const typesThatMustPass = (schemaNode) => {
    let types = found.get(schemaNode);
    if (types === undefined) {
      types = keywordsThatMustPass(schemaNode, document.schemas.get(schemaNode) ?? [], schemas)
        .filter(({ keyword }) => keyword.group.expression.op === "typeIs");
      found.set(schemaNode, types);
    }
    return types;
  };

  return (schemaNode) => {
    const types = typesThatMustPass(schemaNode)
      .map((entry) => ({ keyword: entry.keyword, name: nameInPlace(entry), isOwn: entry.via === undefined }));

    const { links } = schemaGroup(document, schemaNode);
    const seen = new Set([schemaNode]);
    for (let node = schemaNode; ;) {
      const applying = links.filter(({ to }) => to === node);
      if (applying.length !== 1 || applying[0].reference || seen.has(applying[0].from)) {
        return types;
      }

      const { from, keywordUri } = applying[0];
      const inKeyword = findKeyword(from, keywordUri);
      for (const entry of typesThatMustPass(from)) {
        const name = nameInPlace(entry);
        const isInKeyword = entry.applying !== undefined && entry.applying === inKeyword;
        types.push({
          keyword: entry.keyword,
          name: isInKeyword ? name : `${name} next to '${inKeyword?.children[0].value}'`,
          isOwn: false
        });
      }
      seen.add(from);
      node = from;
    }
  };
};

/**
 * The types of value a `typeIs`'s types allow some of. `integer` allows
 * some numbers.
 *
 * @type (types: Set<TypeName>) => Set<string>
 */
const allowedTypes = (types) => {
  /** @type Set<string> */
  const allowed = new Set(types);
  if (allowed.has("integer")) {
    allowed.add("number");
  }
  return allowed;
};
