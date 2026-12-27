import type { JsonSchemaConfig } from "../json-schema.d.ts";
import type { Json } from "@hyperjump/browser";
import type { SessionOptions } from "../session.d.ts";
import type { DocumentSource } from "./document-source.d.ts";

/**
 * Bundle a schema and every schema it references into one compound schema
 * document, the way the 2020-12 specification describes, in any dialect.
 * Each referenced document is embedded in the main schema's definitions
 * (`$defs`, or `definitions` in draft-04 through draft-07) with its
 * identifier, so references find it without being changed, and the bundle
 * gives the same output as the schemas it was made from.
 *
 * The whole document `uri` is in is bundled. References are `$ref` and
 * 2020-12's `$dynamicRef`, including ones in definitions nothing uses.
 * Meta-schemas aren't bundled.
 *
 * The main schema always has `$schema`. It's identified by its URI, unless
 * it's a file. A schema can't be identified by a file, so each embedded
 * file is identified by where it is relative to the main schema, so
 * references between them find the same schemas. The `id` option
 * identifies a main schema from a file, and the embedded files'
 * identifiers are resolved against it. Without `id`, the main schema isn't
 * given an identifier and theirs are relative, so the bundle has to be
 * somewhere they can be resolved against, like a file or a URL. A file
 * with an `$id` of its own, and anything that isn't a file, keeps its URI.
 *
 * @throws Error if a schema can't be embedded: a reference finds a schema
 * that's identified by a different URI, the root of a referenced schema is
 * a `$ref` that replaces the whole object (draft-04 through draft-07),
 * which would ignore its identifier, a file references the main schema by
 * its path and there's no `id`, or the main schema's dialect has nowhere to
 * put it. Also if `id`
 * isn't an absolute URI, is a file, or has a fragment, if it would give
 * two schemas the same identifier, or if the main schema already has a
 * different one.
 * @throws Error if a document the bundle would embed isn't a schema. Its
 * `cause.code` is `ERR_NOT_A_SCHEMA`.
 * @throws SchemaError if a schema has problems. Two documents in the
 * bundle that have different resources with the same URI are a problem
 * (`duplicate-id`).
 * @throws An error from `@hyperjump/browser` if a schema can't be
 * retrieved. Its `cause.code` says why.
 */
export function bundle<S>(config: JsonSchemaConfig<S>, schema: NoInfer<DocumentSource<S>>, options?: SessionOptions & BundleOptions): Promise<Json>;

export type BundleOptions = {
  /**
   * Give every embedded schema `$schema`. By default, one that already has
   * it keeps it, and it's only added to one whose dialect is different from
   * the main schema's. In draft-04 through draft-07, which only allow
   * `$schema` at the document's root, no embedded schema has it.
   */
  alwaysIncludeDialect?: boolean;

  /**
   * The name of an embedded schema in the definitions: its identifier
   * (`uri`, the default) or a random UUID (`uuid`).
   */
  definitionNamingStrategy?: DefinitionNamingStrategy;

  /**
   * Schemas that will be available where the bundle is used, so they aren't
   * embedded, and neither is anything only they reference.
   */
  externalSchemas?: string[];

  /**
   * The main schema's identifier, for a main schema from a file or given as
   * a value without an `$id`, like
   * `https://example.com/schemas/person.schema.json`. Without it, that
   * schema has no identifier in the bundle. A schema can't be
   * identified by a file, so each embedded file is identified relative to
   * it, where the file is relative to the main schema
   * (`https://example.com/schemas/common/address.schema.json`, or
   * `common/address.schema.json` without `id`), and references between them
   * find the same schemas. It's needed for a main schema that a file
   * references by its path. A main schema that isn't a file, or has an
   * `$id`, already has an identifier, so a different `id` is an error. It
   * has to be an absolute URI that isn't a file, without a fragment.
   */
  id?: string;
};

export type DefinitionNamingStrategy = "uri" | "uuid";
