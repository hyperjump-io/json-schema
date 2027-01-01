import type { Plugin } from "unified";
import type { JsonDocumentNode } from "@hyperjump/browser";
import type { CompiledSchema } from "../operations/compile.d.ts";
import type { RuleNeed } from "../lint/lint-rule.d.ts";

export type JsonSchemaValidateOptions = {
  /** The compiled schema to validate the document against */
  compiled: CompiledSchema;

  /**
   * Also annotate the tree with its annotations and what's evaluated
   * (`data.evaluated`), so instance lint rules after it can read them. A
   * valid document is annotated. Annotating is slower than validating.
   *
   * By default, it's on if an instance lint rule in the pipeline needs it.
   * Turn it on for a plugin of your own that reads it. If it's `false`, a
   * rule that needs it fails the file.
   */
  evaluated?: boolean;

  /**
   * Also annotate the tree, and check each `format` that doesn't assert
   * (`data.invalidFormats`), so instance lint rules after it can read them.
   * It can be given with `evaluated`, and its default works the same way.
   * If both are `false`, the tree isn't annotated at all.
   */
  formats?: boolean;
};

/**
 * Validates a JSON document against a schema. This runs after `rejsonParse`.
 *
 * Validation errors are added to the file as errors (`fatal: true`), with
 * their positions in the document and generic messages, like
 * `Fails the constraint at '…'`. The rule ID is the URI of the keyword that failed,
 * and the source is `json-schema`. The failing value is the message's
 * ancestor (`ancestors`), so a reporter can say where it is by its
 * `location`. The tree isn't changed, unless it's annotated for an instance
 * lint rule in the pipeline, or by the `evaluated` or `formats` option.
 *
 * Syntax errors are the parser's to report. A document the parser recovered
 * from is validated as far as it could be parsed, and values that couldn't be
 * parsed aren't evaluated, so they don't add errors of their own.
 *
 * The compiled schema is put on the file as `file.data.jsonSchemaCompiled`,
 * so instance lint rules that run after it can evaluate the instance again,
 * with an evaluation plugin, for what its annotations don't say.
 */
export const jsonSchemaValidate: Plugin<[JsonSchemaValidateOptions], JsonDocumentNode, JsonDocumentNode>;

declare module "vfile" {
  interface DataMap {
    /** The compiled schema the instance was validated against. See {@link jsonSchemaValidate}. */
    jsonSchemaCompiled: CompiledSchema;

    /**
     * What {@link jsonSchemaValidate} annotates a valid instance with. It's
     * there for an invalid one too, which isn't annotated.
     */
    jsonSchemaAnnotated: ReadonlySet<RuleNeed>;
  }
}
