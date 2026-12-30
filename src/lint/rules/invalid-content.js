import { instanceLintRule } from "../lint-rule.js";

/**
 * @import { JsonDocumentNode, JsonNode } from "@hyperjump/browser"
 * @import { VFile } from "vfile"
 */

const contentEncoding = "https://json-schema.org/keyword/contentEncoding";
const contentMediaType = "https://json-schema.org/keyword/contentMediaType";

/** @type import("unified-lint-rule").Plugin<JsonDocumentNode, void> */
const invalidContent = instanceLintRule({ origin: "json-schema-lint:invalid-content", url: "https://hyperjump.io/json-schema/linting/rules/invalid-content/" }, (tree, file) => {
  // A value that couldn't be parsed isn't `json`, and nothing annotated it
  const root = tree.children[0];
  if (root?.type === "json") {
    check(/** @type JsonNode */ (root), file);
  }
});

/**
 * Report a string and the strings in a value whose content isn't what its
 * schema says
 *
 * @type (node: JsonNode, file: VFile) => void
 */
const check = (node, file) => {
  if (node.jsonType === "string") {
    checkString(node, file);
  } else if (node.jsonType === "array") {
    for (const item of node.children) {
      check(item, file);
    }
  } else if (node.jsonType === "object") {
    for (const property of node.children) {
      check(property.children[1], file);
    }
  }
};

/**
 * Every encoding the schemas give a string has to decode it. Its media
 * type is only checked when there's one encoding, or none, since otherwise
 * it isn't known what the content is.
 *
 * @type (node: JsonNode & { jsonType: "string" }, file: VFile) => void
 */
const checkString = (node, file) => {
  const encodings = [...new Set(annotations(node, contentEncoding))];
  /** @type Uint8Array | string | undefined */
  let content = encodings.length === 0 ? node.value : undefined;
  for (const encoding of encodings) {
    const name = encoding.toLowerCase();
    if (!Object.hasOwn(decoders, name)) {
      continue;
    }
    const decoded = decoders[name](node.value);
    if (decoded === undefined) {
      file.message(`'contentEncoding' says this is ${encoding}, but it isn't`, { ancestors: [node] });
      return;
    }
    content = encodings.length === 1 ? decoded : undefined;
  }

  if (content === undefined) {
    return;
  }
  for (const mediaType of new Set(annotations(node, contentMediaType))) {
    if (isJson(mediaType) && !parsesAsJson(content)) {
      file.message(`'contentMediaType' says this is ${mediaType}, but it isn't valid JSON`, { ancestors: [node] });
    }
  }
};

/** @type (node: JsonNode, keywordUri: string) => string[] */
const annotations = (node, keywordUri) => {
  const values = node.data?.annotations?.get(keywordUri) ?? [];
  return /** @type string[] */ (values.filter((value) => typeof value === "string"));
};

// RFC 4648, which the specs say the base encodings are. Each has its
// padding. A decoder returns undefined for text that isn't in its encoding.
const base64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const base32 = /^(?:[A-Z2-7]{8})*(?:[A-Z2-7]{2}={6}|[A-Z2-7]{4}={4}|[A-Z2-7]{5}={3}|[A-Z2-7]{7}=)?$/;
// RFC 4648's alphabet is uppercase, but lowercase is common, and it isn't
// ambiguous
const base16 = /^(?:[0-9A-Fa-f]{2})*$/;
const base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/**
 * The encodings that are checked, each with its decoder. `7bit`, `8bit`,
 * and `binary` are the text as it is. `quoted-printable` and encodings this
 * doesn't know aren't checked.
 *
 * @type Record<string, (text: string) => Uint8Array | string | undefined>
 */
const decoders = {
  "7bit": (text) => /^[\0-\x7F]*$/.test(text) ? text : undefined,
  "8bit": (text) => text,
  "binary": (text) => text,
  "base64": (text) => base64.test(text) ? Uint8Array.from(atob(text), (character) => character.charCodeAt(0)) : undefined,
  "base32": (text) => {
    if (!base32.test(text)) {
      return undefined;
    }
    const bytes = [];
    let bits = 0;
    let value = 0;
    for (const character of text.replace(/=+$/, "")) {
      value = (value << 5) | base32Alphabet.indexOf(character);
      bits += 5;
      if (bits >= 8) {
        bits -= 8;
        bytes.push((value >> bits) & 0xFF);
      }
    }
    return Uint8Array.from(bytes);
  },
  "base16": (text) => base16.test(text) ? Uint8Array.from(text.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16)) : undefined
};

/**
 * `application/json`, and any media type with the `+json` suffix, like
 * `application/geo+json`. Parameters, like `charset`, don't matter.
 *
 * @type (mediaType: string) => boolean
 */
const isJson = (mediaType) => /^[^/;\s]+\/(?:json|[^/;\s]+\+json)\s*(?:;|$)/i.test(mediaType);

/**
 * Whether content parses as JSON. Decoded bytes have to be UTF-8 first.
 *
 * @type (content: Uint8Array | string) => boolean
 */
const parsesAsJson = (content) => {
  try {
    JSON.parse(typeof content === "string" ? content : new TextDecoder("utf-8", { fatal: true }).decode(content));
    return true;
  } catch {
    return false;
  }
};

export default invalidContent;
