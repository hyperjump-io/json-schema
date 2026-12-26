import { encodeIriFragment } from "@hyperjump/uri";
import { toId } from "./identifiers.js";
import { definitionsOf } from "./definition-of.js";
import unknownKeyword, { keywordDefinitionUri } from "./keywords/unknown.js";

/**
 * @import { Dialect } from "./dialect.d.ts"
 * @import * as API from "./annotation.d.ts"
 */

/** @type typeof API.annotation */
export const annotation = (config, node, keyword, dialectUri) => {
  const values = node.data?.annotations?.get(keywordUri(config, keyword, dialectUri)) ?? [];
  return /** @type any[] */ (values);
};

/**
 * A keyword URI is used as it is, so it doesn't need the dialect. An
 * unknown keyword's URI has its name as the fragment, and its definition is
 * registered without it. A name that isn't a keyword in the dialect, or in
 * any of the config's dialects if none is given, is an unknown keyword.
 *
 * @type (config: Parameters<typeof API.annotation>[0], keyword: string, dialectUri?: string) => string
 */
const keywordUri = (config, keyword, dialectUri) => {
  const definitions = definitionsOf(config);
  if (Object.hasOwn(definitions.keywords, keywordDefinitionUri(keyword))) {
    return keyword;
  }

  const uri = dialectUri === undefined
    ? uriInAnyDialect(definitions.dialects, keyword)
    : uriInDialect(definitions.dialects, keyword, dialectUri);
  return uri ?? `${unknownKeyword.uri}#${encodeIriFragment(keyword)}`;
};

/** @type (dialects: Readonly<Record<string, Dialect>>, name: string, dialectUri: string) => string | undefined */
const uriInDialect = (dialects, name, dialectUri) => {
  const id = toId(dialectUri);
  const dialect = dialects[id];
  if (!dialect) {
    throw Error(`The '${id}' dialect isn't one the JSON Schema media types were made with. Read an annotation of a dialect a meta-schema defines by its keyword URI.`);
  }

  return Object.hasOwn(dialect.keywords, name) ? dialect.keywords[name] : undefined;
};

/**
 * The keyword a name is in every dialect. It's `undefined` if no dialect has
 * the name, so it's an unknown keyword in all of them.
 *
 * @type (dialects: Readonly<Record<string, Dialect>>, name: string) => string | undefined
 */
const uriInAnyDialect = (dialects, name) => {
  const [firstId, ...otherIds] = Object.keys(dialects);
  if (firstId === undefined) {
    return undefined;
  }

  const uri = uriInDialect(dialects, name, firstId);
  for (const id of otherIds) {
    const otherUri = uriInDialect(dialects, name, id);
    if (otherUri === uri) {
      continue;
    }

    let difference = `It's a different keyword in the '${firstId}' and '${id}' dialects.`;
    if (uri === undefined) {
      difference = `It's a keyword in the '${id}' dialect, but not in the '${firstId}' dialect.`;
    } else if (otherUri === undefined) {
      difference = `It's a keyword in the '${firstId}' dialect, but not in the '${id}' dialect.`;
    }
    throw Error(`The '${name}' keyword is ambiguous. ${difference} Pass the URI of the dialect you mean, or the keyword's URI.`);
  }

  return uri;
};
