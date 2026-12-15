import type { JsonSchemaConfig } from "../json-schema.d.ts";
import type { ReadonlyJson } from "@hyperjump/browser";
import type { PluggableList } from "unified";
import type { SchemaMessage } from "../schema/schema-error.d.ts";
import type { SessionOptions } from "../session.d.ts";
import type { DocumentSource } from "./document-source.d.ts";

/**
 * Lint the whole document the schema is in: every schema in it, including
 * definitions nothing references, as a file is linted in a unified
 * pipeline. The documents it references aren't linted, but rules can look
 * at them, through the session. A schema given as a value has no
 * positions, so its messages don't have a `place`. It can be any JSON, not
 * only the config's schema type, because finding what's wrong with it is
 * what linting is for.
 *
 * It returns each message as plain data, with its `severity`: `"error"`
 * if the rule is configured as an error, and `"warn"` otherwise. A
 * document with schema problems can't be linted, so its problems are
 * returned instead of thrown.
 *
 * @throws Error if the document at a URI isn't a schema. Its `cause.code` is
 * `ERR_NOT_A_SCHEMA`.
 * @throws An error from `@hyperjump/browser` if the document can't be
 * retrieved. Its `cause.code` says why.
 */
export function lint(config: JsonSchemaConfig, schema: DocumentSource<ReadonlyJson>, options?: SessionOptions & LintOptions): Promise<SchemaMessage[]>;

export type LintOptions = {
  /**
   * The lint plugins: rules and presets, each optionally with its config (`[recommended, [rule, ["error"]]]`).
   * The default is `lint/recommended`.
   */
  plugins?: PluggableList;
};
