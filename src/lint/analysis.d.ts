import type { JsonType } from "@hyperjump/browser";
import type { Expression, Selector, TypeName } from "../kernel/kernel.d.ts";
import type { JsonSchemaKeywordNode, JsonSchemaNode } from "../schema/schema-ast.d.ts";
import type { LintDocument } from "./document.d.ts";
import type { LoweredKeyword } from "./lower.d.ts";

/**
 * The types of value an expression applies to: the ones it can fail, mark,
 * or annotate on. It's what a keyword applies to, from what it lowers to
 * (`LintDocument.schemas`), instead of from its URI. A schema it applies isn't
 * looked into, so it could be about any type. A case only applies where its
 * condition can pass. A keyword with no effect in its schema, like
 * `uniqueItems: false` or `properties: {}`, applies to nothing. A format
 * applies to the types its definition says, if it's known.
 */
export const appliesTo: (document: LintDocument, expression: Expression) => Set<JsonType>;

/**
 * Whether a schema has a keyword that couldn't be lowered, because its value
 * or a sibling's is invalid. Rules run on schemas with problems, and that
 * keyword isn't in `LintDocument.schemas`. A rule that reports that
 * something is missing asks this first, because the keyword might have been
 * what says it. It doesn't tell which keyword, or what it was meant to say.
 * A keyword that never lowers, like `$defs`, doesn't count.
 */
export const hasInvalidKeyword: (document: LintDocument, schemaNode: JsonSchemaNode) => boolean;

/**
 * The types of value a keyword applies to ({@link appliesTo}), in a schema
 * whose keywords are `keywords` (from `LintDocument.schemas`): what its group applies
 * to, and what the groups that read it as a sibling do, like draft-04's
 * `exclusiveMaximum`, which `maximum` reads. They're in the order `null`,
 * `boolean`, `number`, `string`, `array`, `object`.
 */
export const keywordAppliesTo: (document: LintDocument, keywords: LoweredKeyword[], keywordNode: JsonSchemaKeywordNode) => JsonType[];

/**
 * The name of the format a keyword checks or annotates, if that's what it
 * lowers to, whatever the keyword's URI is
 */
export const formatOfKeyword: (keywords: readonly LoweredKeyword[], keywordNode: JsonSchemaKeywordNode) => string | undefined;

/**
 * The types of value an expression can pass, as far as it's known. A schema
 * it applies can pass what `applied` says for its handle, or any type
 * without it.
 */
export const canPass: (expression: Expression, applied?: (handle: string) => Set<JsonType> | undefined) => Set<JsonType>;

/**
 * Whether an expression asserts something on its own: it can fail without a
 * schema, and it doesn't apply one. Checking a value's type (`type`,
 * `const`, `enum`) and `format` aren't counted.
 */
export const assertsOnItsOwn: (expression: Expression) => boolean;

/** A keyword group's operations: what's in its top-level `all`, or the expression itself */
export const operationsOf: (expression: Expression) => Expression[];

/**
 * The keywords in a schema whose keywords are `keywords` (from
 * `LintDocument.schemas`) that lower to `typeIs`, each with its types, and the
 * types they all allow, so a rule about `type` works with any keyword that
 * says the same, and with more than one. `number` allows `integer`, so
 * `number` and `["integer", "string"]` allow `integer`. Keywords that allow
 * no type together allow an empty set. A `type` that allows nothing lowers
 * to `fail`, so it isn't found. It's undefined if no keyword lowers to
 * `typeIs`.
 */
export const typeIsOf: (keywords: LoweredKeyword[]) => {
  keywords: { keywordNode: JsonSchemaKeywordNode; types: Set<TypeName> }[];
  types: Set<TypeName>;
} | undefined;

/**
 * Whether an `eachProperty` selector selects a property name. It's
 * undefined for an `unevaluated` selector, which depends on what's marked,
 * and for a pattern that isn't valid.
 */
export const selects: (select: Selector, name: string) => boolean | undefined;

/**
 * What the keywords of a schema (from `LintDocument.schemas`) apply to a property
 * with the given name: `property` for the name, and `eachProperty` with a
 * selector that selects it, each with its keyword. An `unevaluated`
 * selector isn't included, because what it selects depends on what's
 * marked. It's undefined if a pattern isn't valid, because then what
 * applies is unknown.
 */
export const propertyOperations: (keywords: LoweredKeyword[], name: string) => { keyword: LoweredKeyword; of: Expression }[] | undefined;

/**
 * The property a dependency's condition is that an object has, like the
 * conditions `dependentRequired` and `dependentSchemas` lower to. It's
 * undefined for any other condition.
 */
export const dependsOn: (condition: Expression) => string | undefined;
