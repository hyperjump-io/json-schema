import { typeIsOf } from "./analysis.js";
import { nameInPlace } from "./bounds.js";
import { keywordsThatMustPass } from "./in-place.js";
import { schemaGroup } from "./schema-group.js";
import { findKeyword } from "./utilities.js";

/**
 * @import { JsonSchemaNode } from "../schema/schema-ast.d.ts"
 * @import { LintDocument } from "./document.d.ts"
 * @import { MustPass } from "./in-place.js"
 * @import { LoweredKeyword } from "./lower.d.ts"
 */

/**
 * A `type` that has to pass where a schema applies, and what a message calls
 * it. `isOwn` is whether it's in the schema itself.
 *
 * @typedef {{ keyword: LoweredKeyword; name: string; isOwn: boolean }} TypeInPlace
 */

/**
 * Finds the `type`s that have to pass wherever a schema applies: its own, the
 * ones in the schemas it applies that have to pass, and the ones that have to
 * pass for the schemas it's in that apply it in place, like the one next to
 * the `anyOf` it's in. What refers to a schema isn't followed, because a
 * definition can be meant for other types too.
 *
 * @type (document: LintDocument) => (schemaNode: JsonSchemaNode) => TypeInPlace[]
 */
export const typesInPlaceIn = (document) => {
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
 * What a message calls the `type` that doesn't allow numbers that aren't
 * integers, if integers are allowed. The schema's own comes first, because
 * it's easier to follow.
 *
 * @type (types: TypeInPlace[]) => string | undefined
 */
export const integerTypeIn = (types) => {
  if (!typeIsOf(types.map(({ keyword }) => keyword))?.types.has("integer")) {
    return;
  }

  const integerTypes = types.filter(({ keyword }) => !typeIsOf([keyword])?.types.has("number"));
  return (integerTypes.find(({ isOwn }) => isOwn) ?? integerTypes[0])?.name;
};
