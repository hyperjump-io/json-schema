import type { AnySchema } from "../json-schema.d.ts";

/**
 * A document's URI, or the document itself, like a schema. A string is
 * always a URI, so JSON text is a `TypeError`. A document given
 * as a value is only for that call, in its registry. It's identified by its
 * `$id`, or by a new `urn:uuid:` URI if it doesn't have one, which its
 * relative references are resolved against. An `$id` that a schema in a
 * registry also has is an error, even if they're identical. Nothing is
 * cached, so a schema given as a value is compiled on every call. Use
 * `validator` to validate many instances. A boolean schema has no
 * `$schema`, so it needs the `dialectUri` option.
 *
 * A value is checked against the type argument, like the config's schema
 * type, `V1Schema` for one with the v1 dialect. A URI isn't checked.
 */
export type DocumentSource<S = AnySchema> = string | S;
