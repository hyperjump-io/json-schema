import * as JsonPointer from "@hyperjump/json-pointer";
import { toAbsoluteIri } from "@hyperjump/uri";
import { Reference } from "@hyperjump/browser/jref";
import { encodeUriFragment, toAbsoluteUri } from "./common.js";


export const fromJs = (value, uri = "", pointer = "", parent = undefined) => {
  // Normalize the base URI once rather than for every node
  return buildFromJs(value, uri ? toAbsoluteIri(uri) : "", pointer, parent, undefined);
};

// Pointers are left undefined so they can be computed lazily (see JsonNode). Array items get their index instead.
const buildFromJs = (value, baseUri, pointer, parent, index) => {
  const jsType = typeof value;

  switch (jsType) {
    case "number":
    case "string":
    case "boolean":
      return new JsonNode(baseUri, pointer, value, jsType, noChildren, parent, index);
    case "object":
      if (value === null) {
        return new JsonNode(baseUri, pointer, value, "null", noChildren, parent, index);
      } else if (Array.isArray(value)) {
        const children = new Array(value.length);
        const arrayNode = new JsonNode(baseUri, pointer, value, "array", children, parent, index);
        for (let itemIndex = 0; itemIndex < value.length; itemIndex++) {
          children[itemIndex] = buildFromJs(value[itemIndex], baseUri, undefined, arrayNode, itemIndex);
        }
        return arrayNode;
      } else if (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null) {
        const propertyNames = Object.keys(value);
        const children = new Array(propertyNames.length);
        const objectNode = new JsonNode(baseUri, pointer, value, "object", children, parent, index);
        for (let propertyIndex = 0; propertyIndex < propertyNames.length; propertyIndex++) {
          const propertyName = propertyNames[propertyIndex];
          const propertyChildren = [undefined, undefined];
          const propertyNode = new JsonNode(baseUri, undefined, undefined, "property", propertyChildren, objectNode);
          propertyChildren[0] = new JsonNode(baseUri, undefined, propertyName, "string", noChildren, propertyNode);
          propertyChildren[1] = buildFromJs(value[propertyName], baseUri, undefined, propertyNode, undefined);
          children[propertyIndex] = propertyNode;
        }
        return objectNode;
      } else if (value instanceof Reference) {
        return buildFromJs(value.toJSON(), baseUri, pointer, parent, index);
      }
    default: {
      const type = jsType === "object" ? Object.getPrototypeOf(value).constructor.name || "anonymous" : jsType;
      throw Error(`Not a JSON compatible type: ${type}`);
    }
  }
};

export const fromJson = (json, uri = "") => {
  // The native JSON.parse is much faster at building values than anything we can do in JS, so we use it to get the
  // value and then walk the text in parallel to build the nodes with location data. If JSON.parse fails, we parse
  // without a value to get an error that includes the location.
  let value;
  try {
    value = JSON.parse(json);
  } catch (error) {
    parse(json, uri, undefined);
    throw error;
  }

  return parse(json, uri, value);
};

const parse = (json, uri, value) => {
  const parser = { json, uri: uri ? toAbsoluteIri(uri) : "", offset: 0 };
  skipWhitespace(parser);
  const node = parseValue(parser, undefined, undefined, value);
  skipWhitespace(parser);
  if (parser.offset < json.length) {
    throw unexpectedToken(parser);
  }

  return node;
};

// The value is the corresponding value from JSON.parse (or undefined if JSON.parse failed)
const parseValue = (parser, parent, index, value) => {
  const start = parser.offset;
  const char = parser.json[start];

  switch (char) {
    case "{":
      return parseObject(parser, parent, index, value);
    case "[":
      return parseArray(parser, parent, index, value);
    case "\"":
      return parseString(parser, parent, index, value);
    case "t":
      return parseLiteral(parser, "true", true, "boolean", parent, index);
    case "f":
      return parseLiteral(parser, "false", false, "boolean", parent, index);
    case "n":
      return parseLiteral(parser, "null", null, "null", parent, index);
    default: {
      numberPattern.lastIndex = start;
      if (!numberPattern.test(parser.json)) {
        throw unexpectedToken(parser);
      }
      parser.offset = numberPattern.lastIndex;
      const numberValue = typeof value === "number" ? value : Number(parser.json.slice(start, parser.offset));
      return new JsonSourceNode(parser.uri, numberValue, "number", noChildren, parent, index, start, parser.offset - start);
    }
  }
};

const parseObject = (parser, parent, index, objectValue) => {
  const start = parser.offset++;
  const propertyNames = typeof objectValue === "object" && objectValue !== null ? Object.keys(objectValue) : [];
  const children = new Array(propertyNames.length);
  const objectNode = new JsonSourceNode(parser.uri, objectValue, "object", children, parent, index, start);
  let propertyCount = 0;

  skipWhitespace(parser);
  if (parser.json[parser.offset] === "}") {
    parser.offset++;
  } else {
    while (true) {
      if (parser.json[parser.offset] !== "\"") {
        throw unexpectedToken(parser);
      }

      const propertyStart = parser.offset;
      const propertyNode = new JsonSourceNode(parser.uri, undefined, "property", [undefined, undefined], objectNode, undefined, propertyStart);
      // Using the property name string from the value (when it matches) makes the value lookup below much faster
      const keyNode = parseString(parser, propertyNode, undefined, propertyNames[propertyCount]);
      propertyNode.children[0] = keyNode;

      skipWhitespace(parser);
      propertyNode.colonOffset = parser.offset;
      expect(parser, ":");
      skipWhitespace(parser);

      const valueNode = parseValue(parser, propertyNode, undefined, objectValue?.[keyNode.value]);
      propertyNode.children[1] = valueNode;
      propertyNode.length = parser.offset - propertyStart;

      children[propertyCount++] = propertyNode;

      skipWhitespace(parser);
      if (parser.json[parser.offset] === ",") {
        parser.offset++;
        skipWhitespace(parser);
      } else {
        expect(parser, "}");
        break;
      }
    }
  }

  // More properties in the text than keys in the value means there were duplicate keys
  if (propertyCount !== propertyNames.length) {
    children.length = propertyCount;
    objectNode.children = removeDuplicateProperties(children);
  }

  objectNode.length = parser.offset - start;
  return objectNode;
};

// Like JSON.parse, the last value wins, but the property keeps its original place in the order. Nodes under the
// overwritten properties are discarded, so it doesn't matter that their values don't line up with JSON.parse's value.
const removeDuplicateProperties = (properties) => {
  const propertyIndexes = new Map();
  const result = [];
  for (const property of properties) {
    const propertyName = property.children[0].value;
    if (propertyIndexes.has(propertyName)) {
      result[propertyIndexes.get(propertyName)] = property;
    } else {
      propertyIndexes.set(propertyName, result.length);
      result.push(property);
    }
  }

  return result;
};

const parseArray = (parser, parent, index, arrayValue) => {
  const start = parser.offset++;
  const children = new Array(Array.isArray(arrayValue) ? arrayValue.length : 0);
  const arrayNode = new JsonSourceNode(parser.uri, arrayValue, "array", children, parent, index, start);
  let itemCount = 0;

  skipWhitespace(parser);
  if (parser.json[parser.offset] === "]") {
    parser.offset++;
  } else {
    while (true) {
      children[itemCount] = parseValue(parser, arrayNode, itemCount, arrayValue?.[itemCount]);
      itemCount++;

      skipWhitespace(parser);
      if (parser.json[parser.offset] === ",") {
        parser.offset++;
        skipWhitespace(parser);
      } else {
        expect(parser, "]");
        break;
      }
    }
  }

  // Normally a no-op. Under a duplicate property that gets discarded, arrayValue might not match the text.
  children.length = itemCount;

  arrayNode.length = parser.offset - start;
  return arrayNode;
};

const parseString = (parser, parent, index, expected) => {
  const start = parser.offset;
  const json = parser.json;

  // Fast path: most strings have no escapes, so the value is just the text between the quotes
  plainStringPattern.lastIndex = start;
  if (plainStringPattern.test(json)) {
    const end = plainStringPattern.lastIndex;
    parser.offset = end;
    const stringValue = typeof expected === "string" && expected.length === end - start - 2 && json.startsWith(expected, start + 1)
      ? expected
      : json.slice(start + 1, end - 1);
    return new JsonSourceNode(parser.uri, stringValue, "string", noChildren, parent, index, start, end - start);
  }

  // Raw control characters and invalid escapes are rejected here
  stringPattern.lastIndex = start;
  if (!stringPattern.test(json)) {
    throw unexpectedToken(parser, "Invalid string");
  }

  const end = stringPattern.lastIndex;
  parser.offset = end;
  return new JsonSourceNode(parser.uri, JSON.parse(json.slice(start, end)), "string", noChildren, parent, index, start, end - start);
};

const parseLiteral = (parser, literal, literalValue, type, parent, index) => {
  const start = parser.offset;
  if (!parser.json.startsWith(literal, start)) {
    throw unexpectedToken(parser);
  }

  parser.offset += literal.length;
  return new JsonSourceNode(parser.uri, literalValue, type, noChildren, parent, index, start, literal.length);
};

const numberPattern = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
// JSON doesn't allow raw control characters in strings
/* eslint-disable no-control-regex */
const plainStringPattern = /"[^"\\\x00-\x1f]*"/y;
const stringPattern = /"[^"\\\x00-\x1f]*(?:\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4})[^"\\\x00-\x1f]*)*"/y;
/* eslint-enable no-control-regex */

const skipWhitespace = (parser) => {
  const json = parser.json;
  let offset = parser.offset;
  while (true) {
    const charCode = json.charCodeAt(offset);
    if (charCode !== 32 /* space */ && charCode !== 10 /* \n */ && charCode !== 13 /* \r */ && charCode !== 9 /* \t */) {
      break;
    }
    offset++;
  }
  parser.offset = offset;
};

const expect = (parser, char) => {
  if (parser.json[parser.offset] !== char) {
    throw unexpectedToken(parser, `Expected '${char}'`);
  }
  parser.offset++;
};

const unexpectedToken = (parser, message = undefined) => {
  const found = parser.offset < parser.json.length ? `'${parser.json[parser.offset]}'` : "end of input";
  return SyntaxError(`${message ?? "Unexpected token"}: found ${found} at offset ${parser.offset}`);
};

export const cons = (baseUri, pointer, value, type, children, parent, offset = undefined, length = undefined, colonOffset = undefined) => {
  baseUri = baseUri ? toAbsoluteIri(baseUri) : "";
  if (offset === undefined && length === undefined && colonOffset === undefined) {
    return new JsonNode(baseUri, pointer, value, type, children, parent);
  } else {
    const node = new JsonSourceNode(baseUri, value, type, children, parent, undefined, offset, length);
    node.pointer = pointer;
    node.colonOffset = colonOffset;
    return node;
  }
};

// Instances can have millions of nodes, so nodes are kept as small as possible. Anything that isn't needed often is
// computed or created on demand rather than stored in every node. Leaf nodes share one empty children array.
const noChildren = Object.freeze([]);

// Expects an already normalized baseUri. Building pointers for every node is expensive and most of them are never
// used, so if no pointer is given, it's computed from the parent's pointer the first time it's needed. Until then, the
// pointer slot holds the node's index for array items.
//
// Annotations are rarely used, so they're stored outside the node.
const annotations = new WeakMap();

class JsonNode {
  #pointerOrIndex;
  #uri;

  constructor(baseUri, pointer, value, type, children, parent, index = undefined) {
    this.baseUri = baseUri;
    this.#pointerOrIndex = pointer ?? index;
    this.value = value;
    this.type = type;
    this.children = children;
    this.parent = parent;
  }

  get pointer() {
    if (typeof this.#pointerOrIndex !== "string") {
      this.#pointerOrIndex = computePointer(this, this.#pointerOrIndex);
    }
    return this.#pointerOrIndex;
  }

  set pointer(pointer) {
    this.#pointerOrIndex = pointer;
    this.#uri = undefined;
  }

  // Encoding the pointer is expensive and plugins can ask for it for every keyword, so it's only done once
  get uri() {
    this.#uri ??= computeUri(this);
    return this.#uri;
  }

  get root() {
    return this.parent === undefined ? this : this.parent.root;
  }

  get annotations() {
    let nodeAnnotations = annotations.get(this);
    if (nodeAnnotations === undefined) {
      nodeAnnotations = {};
      annotations.set(this, nodeAnnotations);
    }
    return nodeAnnotations;
  }

  set annotations(nodeAnnotations) {
    annotations.set(this, nodeAnnotations);
  }
}

// A node with its location in the source text (see fromJson)
class JsonSourceNode extends JsonNode {
  constructor(baseUri, value, type, children, parent, index, offset, length = undefined) {
    super(baseUri, undefined, value, type, children, parent, index);
    this.offset = offset;
    this.length = length;
    this.colonOffset = undefined;
  }
}

const computePointer = (node, index) => {
  const parent = node.parent;
  if (parent === undefined) {
    return "";
  } else if (node.type === "property") {
    return JsonPointer.append(node.children[0].value, parent.pointer);
  } else if (parent.type === "property") {
    return parent.children[0] === node ? "*" + parent.pointer : parent.pointer;
  } else {
    return JsonPointer.append(index, parent.pointer);
  }
};

export const get = (uri, instance) => {
  const schemaId = toAbsoluteUri(uri);
  if (schemaId !== instance.baseUri && schemaId !== "") {
    throw Error(`Reference '${uri}' is not local to '${instance.baseUri}'`);
  }

  // This is called for every annotation, so it gets the fragment without a full IRI parse
  const fragmentStart = uri.indexOf("#");
  let pointer = fragmentStart === -1 ? "" : decodeURIComponent(uri.slice(fragmentStart + 1));
  let isPropertyNamePointer = false;
  if (pointer.startsWith("*")) {
    pointer = pointer.slice(1);
    isPropertyNamePointer = true;
  }

  let result = instance.root;
  for (let segment of JsonPointer.pointerSegments(pointer)) {
    if (result === undefined) {
      break;
    }

    segment = segment === "-" && typeOf(result) === "array" ? length(result) : segment;
    result = step(segment, result);
  }

  return isPropertyNamePointer
    ? (result?.parent?.type === "property" ? result.parent.children[0] : undefined)
    : result;
};

export const uri = (node) => node instanceof JsonNode ? node.uri : computeUri(node);
const computeUri = (node) => `${node.baseUri}#${encodeUriFragment(node.pointer)}`;
export const value = (node) => node.value;
export const typeOf = (node) => node.type;
export const has = (key, node) => Object.hasOwn(node.value, key);

export const step = (key, node) => {
  switch (node.type) {
    case "object": {
      const property = node.children.find((propertyNode) => {
        return value(propertyNode.children[0]) === key;
      });
      return property?.children[1];
    }
    case "array": {
      // "-" is passed in as the array's length: the member after the last item.
      if (typeof key !== "string") {
        return node.children[key];
      }

      return isIndex(key) ? node.children[Number(key)] : undefined;
    }
    default:
      return;
  }
};

// RFC 6901 array-index: "0", or digits without a leading "0", and no bigger than the largest
// JavaScript array index. A character loop, because it's faster than a regex. parseInt would
// accept "01", "1abc", and " 1".
const MAX_ARRAY_INDEX = 2 ** 32 - 2;

const isIndex = (segment) => {
  const size = segment.length;
  if (size === 0 || size > 10 || (segment.charCodeAt(0) === 48 && size > 1)) {
    return false;
  }

  for (let index = 0; index < size; index++) {
    const code = segment.charCodeAt(index);
    if (code < 48 || code > 57) {
      return false;
    }
  }

  return size < 10 || Number(segment) <= MAX_ARRAY_INDEX;
};

// Array iterators are much faster than generators
export const iter = (node) => node.type === "array" ? node.children.values() : noChildren.values();

export const keys = (node) => {
  return node.type === "object" ? node.children.map((property) => property.children[0]).values() : noChildren.values();
};

export const values = (node) => {
  if (node.type !== "object") {
    return noChildren.values();
  }

  const result = [];
  for (const property of node.children) {
    if (property.children[1]) {
      result.push(property.children[1]);
    }
  }
  return result.values();
};

export const entries = (node) => {
  if (node.type !== "object") {
    return noChildren.values();
  }

  const result = [];
  for (const property of node.children) {
    if (property.children.length === 2) {
      result.push(property.children);
    }
  }
  return result.values();
};

export const length = (node) => {
  if (node.type !== "array") {
    return;
  }

  return node.children.length;
};

export const allNodes = function* (node) {
  yield node;

  switch (typeOf(node)) {
    case "object":
      for (const child of values(node)) {
        yield* allNodes(child);
      }
      break;
    case "array":
      for (const child of iter(node)) {
        yield* allNodes(child);
      }
      break;
  }
};
