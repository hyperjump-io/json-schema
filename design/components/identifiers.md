# Identifiers

Identifiers are IRIs, handled with `@hyperjump/uri` v2, like browser's
(see its
[Identifiers are IRIs](https://github.com/hyperjump-io/browser/blob/main/design/principles/identifiers-are-iris.md)).
Its functions don't check input or normalize output, and its types say
which a string is (`Iri`, `AbsoluteIri`, `NormalizedIri`). Where a value
comes from decides its type:

- A value from outside is a `string`, checked once where it comes in: URIs
  given to the API and config, `$id`, `$ref`, and `$schema`, and a
  restored kernel's URI.
- A value the library hands out is branded: a resource's `uri`, a node's
  `location` and `href`, and a `SchemaMessage`'s `uri`.

## Normalized where they're keys

An identifier is normalized where equivalent ones have to be the same,
because normalizing costs something and changes how it reads.

- Resources, dialects, vocabularies, and registry entries are kept by an
  `Id` (`src/identifiers.js`), an `AbsoluteIri & NormalizedIri`, made by
  `toId` from outside strings and by `resolveId` from a reference against
  a base. A resource's `uri` is an `Id`, so node locations are normalized
  too.
  - Rejected: normalizing a key only on a miss. Only `toId`'s lookups
    normalize, a few times a call, and `resolveId`'s keys must be
    normalized anyway. It adds a second lookup to every miss to save
    unmeasured work.
- A `href` is normalized when it's resolved, so it's the same string as
  the `location` it finds. Lint and bundling compare it with locations
  and use it as a handle.
  - Rejected: normalizing where lint and bundling compare. It would save
    validation one of the two or three normalizations each `href` gets.
    Lint needed eight places that normalized the same `href` repeatedly,
    and a rule the types can't enforce, because lint's lookups also take
    kernel handles, which are `string`s.
  - Lint's tests with references that aren't normalized
    (`#/definitions/%61`, `HTTPS://Example.com/…`) stay, since lint must
    handle them whichever layer normalizes.
- A compiled kernel's URIs are locations, so `kernel-uris.js` casts them
  for `toRelativeIri` rather than normalizing again.

## Looking up a document

`browse` does every lookup with the URL it parsed. Where that meets this
package's identifiers, the URL becomes an `Id` (`urlToIri`, then `toId`):
in a session's `fetch`, to look in the registries, and to find a node's
resource.

- Rejected: overriding `browse` to work out the `Id` first. The URI was
  checked twice, and the override stood between the session and
  everything it found.

## `setBaseUri` takes a reference

A resolve hook gives `setBaseUri` the reference as written, and the
resolver resolves it against the schema's base, like `setReference`. So
`ResolveContext` has no `baseUri`.

- A registry entry without a retrieval URI has no base, and v2 doesn't
  take `""` as one, so each `id` keyword would have handled that.
  `resolveId` does it once, and reports a relative reference with no
  base.
- A value is checked once, by `setBaseUri` or in `#reference`. Only
  draft-04–07's fragment-only `id`, which doesn't call `setBaseUri`,
  checks its own value. So an invalid 2019-09 or later `$id` with a
  fragment is reported for the fragment.
- `resolveSchema` checks a document's URI even when browser already did.
  Skipping it would need an entry point that isn't public, since
  `index.js` exports everything in `resolve.js`. It's once per document.

## Messages say what's wrong

A message about an invalid identifier (`$id`, `$ref`, `$schema`,
`$vocabulary`) gives `@hyperjump/uri`'s explanation:
`'http://ex ample.com/' isn't a valid URI reference: " " isn't allowed in a host, at 9`.

- `iriProblem` takes the explanation from `InvalidIriError`'s message, so
  a change to that format shows up in these messages' tests. Rejected for
  now: an explanation property in `@hyperjump/uri`, which needs a release
  for one property.
- A non-string where a reference is expected is "Expected a URI
  reference": there's nothing to explain.
- The message is placed on the wrong characters (`iriPlace`), so an
  editor underlines the space, not the whole URI. Those are indexes into
  the value, which match the text only without escapes. Otherwise, or
  when the error is about another string or something missing (like a
  scheme), it's on the whole value.

## Kernels are data

A kernel's handles stay `string`s: a restored kernel without a URI keeps
relative handles, and optimizations name copies with a space, so a copy
isn't an IRI-reference. Messages name handles with `handleName`. A
keyword's location isn't a handle, and copies keep their keywords'
locations, so `absoluteKeywordLocation` is always an IRI-reference.

- Rejected: branding handles. The only brand true of every handle is an
  opaque one, which `@hyperjump/uri` doesn't take, and an `IriReference`
  brand wouldn't catch a lint site that doesn't normalize a `href`,
  because every `Iri` is an `IriReference`.
- A restored kernel's handles aren't checked. Only lowered locations are
  serialized (copies are made when an evaluator is built), so each is an
  IRI-reference. `restore` trusts the rest of the shape too, so a kernel
  not made by `serialize` evaluates wrongly rather than throwing.

## Known limitations

- A plain-name fragment in a draft-04–07 `$id` is the anchor as written,
  so `#%66oo` isn't the anchor `foo`. It isn't a valid anchor name either
  way.
- A relative URI isn't looked for in the registries, because the context
  URI it's resolved against is browser's. A registry schema can't have a
  `file:` URI, so it only matters in a web page.
