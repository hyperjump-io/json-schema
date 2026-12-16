import type { Iri } from "@hyperjump/uri";
import type { Point, Position } from "unist";
import type { toVFileMessage } from "../output/validation-error.d.ts";

/**
 * A problem with a schema document. It's plain data, like a validation
 * error, so it can be collected and passed around. Use
 * {@link toVFileMessage} to report it with unified tooling.
 */
export type SchemaMessage = {
  /**
   * `"json"` for a syntax error or the parser's warning, like a property
   * name an object has more than once, and `"json-schema"` for a schema
   * problem
   */
  source: string;

  /**
   * What kind of problem it is. A problem with a keyword's value has the
   * keyword's URI.
   */
  ruleId: string;

  /**
   * A schema with an error can't be used. Every schema problem is an error.
   * The parser's warnings are warnings. They're named like lint rules'
   * severities.
   */
  severity: "error" | "warn";

  /** The URI of the document it's in */
  uri: Iri;

  /**
   * Where the document came from, for a schema from a registry with an
   * `origin`, like the path of the file it was read from
   */
  origin?: string;

  /** Where it is in the document's text */
  place?: Point | Position;

  /**
   * The URI of the value it's about: for a schema, the canonical URI of the
   * value, its resource's URI and a JSON Pointer, and for an instance, the
   * document's URI and a JSON Pointer. A document given as a value has no
   * positions, so this is how its messages say where they are. It's the
   * location of the innermost of the message's `ancestors` that has one. A
   * property's is its value's, and a property name has none.
   */
  location?: string;

  /** A description of the problem for people */
  message: string;

  /** A page about the problem, like a lint rule's documentation */
  url?: string;

  /** What caused it, such as why a dialect couldn't be found */
  cause?: unknown;
};

/**
 * A schema can't be used because of problems in a document it needs. It has
 * every problem in that document, not only the first.
 */
export class SchemaError extends Error {
  /**
   * Syntax errors first, then schema problems, then the parser's warnings,
   * which don't keep a schema from being used, but are reported with what
   * does
   */
  messages: SchemaMessage[];

  constructor(messages: SchemaMessage[]);
}
