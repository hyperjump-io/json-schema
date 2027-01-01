import { instanceLintRule } from "../lint-rule.js";

/**
 * @import { JsonDocumentNode, JsonNode } from "@hyperjump/browser"
 * @import { VFile } from "vfile"
 */

const contentEncoding = "https://json-schema.org/keyword/contentEncoding";
const contentMediaType = "https://json-schema.org/keyword/contentMediaType";

/** @type import("unified-lint-rule").Plugin<JsonDocumentNode, void> */
const invalidContent = instanceLintRule({ origin: "json-schema-lint:invalid-content", url: "https://hyperjump.io/json-schema/linting/rules/invalid-content/", needs: ["annotations"] }, (tree, file) => {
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
 * A string has to be in every encoding its schemas give it. Its media type
 * is only checked when there's one encoding, or none, since otherwise it
 * isn't known what the content is.
 *
 * @type (node: JsonNode & { jsonType: "string" }, file: VFile) => void
 */
const checkString = (node, file) => {
  const names = [...new Set(annotations(node, contentEncoding))];
  for (const name of names) {
    if (encodings.get(name.toLowerCase())?.isValid(node.value) === false) {
      file.message(`The value isn't valid ${name}`, { ancestors: [node] });
      return;
    }
  }

  const encoding = names.length === 0 ? identity : encodings.get(names[0].toLowerCase());
  const mediaTypeNames = annotations(node, contentMediaType);
  const expected = mediaTypes.filter(({ names }) => mediaTypeNames.some((name) => names.test(name)));
  if (names.length > 1 || encoding === undefined || expected.length === 0) {
    return;
  }

  const content = encoding.decode(node.value);
  const text = typeof content === "string" ? content : utf8(content);
  for (const { description, isValid } of expected) {
    if (text === undefined || !isValid(text)) {
      file.message(`The ${typeof content === "string" ? "" : "decoded "}value isn't ${description}`, { ancestors: [node] });
    }
  }
};

/** @type (node: JsonNode, keywordUri: string) => string[] */
const annotations = (node, keywordUri) => {
  const values = node.data?.annotations?.get(keywordUri) ?? [];
  return /** @type string[] */ (values.filter((value) => typeof value === "string"));
};

/**
 * `decode` is only for text that `isValid`. It's the text itself in an
 * encoding that leaves text as it is.
 *
 * @typedef {{
 *   isValid: (text: string) => boolean;
 *   decode: (text: string) => Uint8Array | string;
 * }} Encoding
 */

/** @type Encoding */
const identity = { isValid: () => true, decode: (text) => text };

/**
 * Whether text is in one of RFC 4648's base encodings. `invalid` matches a
 * character that isn't in its alphabet, `size` is how many characters a
 * full group has, and `partial` is how many the last one can have before its
 * padding.
 *
 * It isn't one regular expression, because repeating a group overflows the
 * stack for a string of a few megabytes.
 *
 * @type (text: string, encoding: { invalid: RegExp; size: number; partial: number[]; optionalPadding?: boolean }) => boolean
 */
const isBase = (text, { invalid, size, partial, optionalPadding = false }) => {
  const length = unpaddedLength(text);
  const padding = text.length - length;
  const last = length % size;
  const isPadded = last === 0 ? padding === 0 : last + padding === size;
  return (last === 0 || partial.includes(last))
    && (isPadded || (optionalPadding && padding === 0))
    && !invalid.test(text.slice(0, length));
};

/** @type (text: string) => number */
const unpaddedLength = (text) => {
  let length = text.length;
  while (text[length - 1] === "=") {
    length--;
  }
  return length;
};

// MIME's base64 (RFC 2045), which draft-07 refers to, wraps lines. Later
// drafts refer to RFC 4648's, but an annotation doesn't say which it's from.
/** @type (text: string) => string */
const unwrapped = (text) => text.replaceAll(/[\r\n]/g, "");

/** @type (text: string) => Uint8Array */
const decodeBase64 = (text) => Uint8Array.from(atob(text), (character) => character.charCodeAt(0));

/** @type (text: string, alphabet: string) => Uint8Array */
const decodeBase32 = (text, alphabet) => {
  const bytes = [];
  let bits = 0;
  let value = 0;
  for (const character of text.slice(0, unpaddedLength(text))) {
    value = (value << 5) | alphabet.indexOf(character);
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >> bits) & 0xFF);
    }
  }
  return Uint8Array.from(bytes);
};

const base64 = { size: 4, partial: [2, 3] };
const base32 = { size: 8, partial: [2, 4, 5, 7] };

/**
 * The encodings that are checked, by name in lowercase. `7bit`, `8bit`, and
 * `binary` are the text as it is. `quoted-printable` and encodings this
 * doesn't know aren't checked.
 *
 * @type Map<string, Encoding>
 */
const encodings = new Map([
  ["7bit", { ...identity, isValid: (text) => !/[^\0-\x7F]/.test(text) }],
  ["8bit", identity],
  ["binary", identity],
  ["base64", {
    isValid: (text) => isBase(unwrapped(text), { ...base64, invalid: /[^A-Za-z0-9+/]/ }),
    decode: (text) => decodeBase64(unwrapped(text))
  }],
  // It's usually written without padding, as in JSON Web Tokens
  ["base64url", {
    isValid: (text) => isBase(text, { ...base64, invalid: /[^A-Za-z0-9_-]/, optionalPadding: true }),
    decode: (text) => decodeBase64(text.replaceAll("-", "+").replaceAll("_", "/"))
  }],
  ["base32", {
    isValid: (text) => isBase(text, { ...base32, invalid: /[^A-Z2-7]/ }),
    decode: (text) => decodeBase32(text, "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567")
  }],
  ["base32hex", {
    isValid: (text) => isBase(text, { ...base32, invalid: /[^0-9A-V]/ }),
    decode: (text) => decodeBase32(text, "0123456789ABCDEFGHIJKLMNOPQRSTUV")
  }],
  // RFC 4648's alphabet is uppercase, but lowercase is common, and it isn't
  // ambiguous
  ["base16", {
    isValid: (text) => text.length % 2 === 0 && !/[^0-9A-Fa-f]/.test(text),
    decode: (text) => Uint8Array.from(text.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16))
  }]
]);

/**
 * Text that bytes are in UTF-8, or undefined if they aren't
 *
 * @type (bytes: Uint8Array) => string | undefined
 */
const utf8 = (bytes) => {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return undefined;
  }
};

/**
 * The value of JSON text, or undefined if it isn't JSON
 *
 * @type (text: string) => unknown
 */
const parsed = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/**
 * Whether text is a JSON Web Token: the parts of a signed (RFC 7515) or
 * encrypted (RFC 7516) one, in base64url without padding. Any part but the
 * header can be empty, like the signature of an unsecured one.
 *
 * @type (text: string) => boolean
 */
const isJwt = (text) => {
  const parts = text.split(".");
  const base64url = /** @type Encoding */ (encodings.get("base64url"));
  if ((parts.length !== 3 && parts.length !== 5) || !parts.every((part) => !part.includes("=") && base64url.isValid(part))) {
    return false;
  }

  const headerText = utf8(/** @type Uint8Array */ (base64url.decode(parts[0])));
  const header = headerText === undefined ? undefined : parsed(headerText);
  return typeof header === "object" && header !== null && !Array.isArray(header);
};

/**
 * The media types that are checked. `names` also matches ones with the
 * format's suffix, like `application/geo+json` and `application/at+jwt`.
 * Parameters, like `charset`, don't matter.
 *
 * @type { { names: RegExp; description: string; isValid: (text: string) => boolean }[] }
 */
const mediaTypes = [
  {
    names: /^[^/;\s]+\/(?:json|[^/;\s]+\+json)\s*(?:;|$)/i,
    description: "valid JSON",
    isValid: (text) => parsed(text) !== undefined
  },
  {
    names: /^[^/;\s]+\/(?:jwt|[^/;\s]+\+jwt)\s*(?:;|$)/i,
    description: "a valid JSON Web Token",
    isValid: isJwt
  }
];

export default invalidContent;
