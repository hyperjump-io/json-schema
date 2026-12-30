import { formatOfKeyword, keywordAppliesTo, typeIsOf } from "../analysis.js";
import { documentForLint } from "../document.js";
import { lintRule } from "../lint-rule.js";
import { list } from "../list.js";
import { typesInPlaceIn } from "../types-in-place.js";

/**
 * @import { JsonType } from "@hyperjump/browser"
 * @import { JsonSchemaDocumentNode, JsonSchemaKeywordNode } from "../../schema/schema-ast.d.ts"
 * @import { TypeName } from "../../kernel/kernel.d.ts"
 * @import { TypeInPlace } from "../types-in-place.js"
 */

const plurals = {
  null: "null",
  boolean: "booleans",
  number: "numbers",
  string: "strings",
  array: "arrays",
  object: "objects"
};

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
