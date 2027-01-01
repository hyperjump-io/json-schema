import type { JsonSchemaConfig } from "../json-schema.d.ts";
import type { ReadonlyJson } from "@hyperjump/browser";
import type { PluggableList } from "unified";
import type { SchemaMessage } from "../schema/schema-error.d.ts";
import type { SessionOptions } from "../session.d.ts";
import type { DocumentSource } from "./document-source.d.ts";

/**
 * Lint a document: a schema, or an instance of a schema.
 *
 * A schema's whole document is linted: every schema in it, including
 * definitions nothing references, as a file is linted in a unified
 * pipeline. The documents it references aren't linted, but rules can look
 * at them, through the session. It can be any JSON, not only the config's
 * schema type, because finding what's wrong with it is what linting is for.
 * A schema's problems are returned instead of thrown. They come first, and
 * the rules still run, as they do in a pipeline, so they have to expect
 * keywords with invalid values. A syntax error the parser can't recover
 * from leaves nothing to lint, so it's all that's returned.
 *
 * An instance is validated against its schema and annotated with what's
 * evaluated, and then its rules run, as in a pipeline with
 * `jsonSchemaValidate`. An invalid instance isn't annotated, so rules that
 * read annotations find nothing in it, and its syntax and validation
 * errors are what's returned. If its schema has problems, they're
 * returned.
 *
 * What a document is:
 *
 * - With a `$schema` that's a dialect, it's a schema. With the `schema`
 *   option, it's also an instance of that schema, and it's linted as both.
 * - Otherwise, with the `schema` option, it's an instance of that schema.
 * - Otherwise, with a `$schema`, it's an instance of the schema it names.
 * - Otherwise, a value is a schema in the default dialect, and JSON text,
 *   like a `.json` file, is an error, because it's an instance without a
 *   schema. A `.schema.json` file is a schema.
 *
 * It returns each message as plain data, with its `severity`: `"error"`
 * if the rule is configured as an error, or for a problem that keeps the
 * document from being used, and `"warn"` otherwise. A document given as
 * a value has no positions, so its messages don't have a `place`, but they
 * have a `valueLocation`.
 *
 * @throws Error if the document is JSON that doesn't say what it's an
 * instance of. Its `cause.code` is `ERR_NOT_A_SCHEMA`.
 * @throws An error from `@hyperjump/browser` if the document or an
 * instance's schema can't be retrieved. Its `cause.code` says why.
 */
export function lint(config: JsonSchemaConfig, document: DocumentSource<ReadonlyJson>, options?: SessionOptions & LintOptions): Promise<SchemaMessage[]>;

export type LintOptions = {
  /**
   * The lint plugins: rules and presets, each optionally with its config (`[recommended, [rule, ["error"]]]`).
   * Schema rules and instance rules can be in the same list: each only
   * lints its own kind of document. The default is `lint/recommended`.
   */
  plugins?: PluggableList;

  /**
   * The schema the document is an instance of. A schema is linted as a
   * schema and as an instance of it, for example to check it against
   * another meta-schema. Its schema messages come first.
   */
  schema?: DocumentSource;
};
